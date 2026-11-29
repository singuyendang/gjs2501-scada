import type {
  AlarmRecord,
  AnalogSensor,
  EquipmentUnit,
  PlantState,
  SensorAlarmLevel,
  ValveUnit,
} from '../types/scada.ts';
import { clamp, cvToVfdHz, manualSpToVfdHz, stepPidLoop } from './pid.ts';

function formatRealDateTime(d: Date): { date: string; time: string } {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return { date: `${dd}/${mm}/${yyyy}`, time: `${hh}:${mi}:${ss}` };
}

function evalSensorLevel(s: AnalogSensor): SensorAlarmLevel {
  if (s.faulted) return 'FAULT';
  const a = s.alarms;
  if (a.hhaEn && s.pv >= a.hhaSP) return 'HHA';
  if (a.llaEn && s.pv <= a.llaSP) return 'LLA';
  if (a.haEn && s.pv >= a.haSP) return 'HA';
  if (a.laEn && s.pv <= a.laSP) return 'LA';
  return 'NORMAL';
}

function syncAlarm(
  alarms: AlarmRecord[],
  nextNumRef: { v: number },
  simTimeSec: number,
  tag: string,
  subsystem: 'pcw' | 'exh',
  severity: AlarmRecord['severity'] | null,
  message: string
): AlarmRecord[] {
  const now = formatRealDateTime(new Date());
  const existingIdx = alarms.findIndex((a) => a.tag === tag && a.active);

  if (severity === null) {
    if (existingIdx >= 0) {
      const copy = [...alarms];
      const cur = copy[existingIdx];
      copy[existingIdx] = {
        ...cur,
        active: false,
        wentOutTime: now.time,
        state: cur.acknowledged ? 'WENT_OUT_ACK' : 'WENT_OUT',
      };
      return copy;
    }
    return alarms;
  }

  if (existingIdx >= 0) {
    if (alarms[existingIdx].severity === severity) return alarms;
    const copy = [...alarms];
    const cur = copy[existingIdx];
    copy[existingIdx] = {
      ...cur,
      active: false,
      wentOutTime: now.time,
      state: cur.acknowledged ? 'WENT_OUT_ACK' : 'WENT_OUT',
    };
    const rec: AlarmRecord = {
      id: `${tag}-${nextNumRef.v}`,
      number: nextNumRef.v++,
      timestamp: now.time,
      cameInDate: now.date,
      cameInTime: now.time,
      wentOutTime: null,
      ackTime: null,
      simTimeSec,
      tag,
      subsystem,
      alarmClass: severity === 'HA' || severity === 'LA' ? 'WARNING' : 'ALARM',
      severity,
      message,
      state: 'CAME_IN',
      active: true,
      acknowledged: false,
    };
    return [rec, ...copy].slice(0, 250);
  }

  const rec: AlarmRecord = {
    id: `${tag}-${nextNumRef.v}`,
    number: nextNumRef.v++,
    timestamp: now.time,
    cameInDate: now.date,
    cameInTime: now.time,
    wentOutTime: null,
    ackTime: null,
    simTimeSec,
    tag,
    subsystem,
    alarmClass: severity === 'HA' || severity === 'LA' ? 'WARNING' : 'ALARM',
    severity,
    message,
    state: 'CAME_IN',
    active: true,
    acknowledged: false,
  };
  return [rec, ...alarms].slice(0, 250);
}

function stepValve(v: ValveUnit, autoTargetPct: number | null, dt: number): ValveUnit {
  if (v.faulted) return v;
  let target = v.targetPct;
  if (v.mode === 'AUTO' && !v.manualOnly && autoTargetPct !== null) {
    target = clamp(autoTargetPct, 0, 100);
  } else if (v.kind === 'XVAL') {
    target = v.cmdOpen ? 100 : 0;
  }
  const rate = v.kind === 'XVAL' ? 28 : 22; // % per second
  const diff = target - v.positionPct;
  const maxStep = rate * dt;
  const nextPos = Math.abs(diff) <= maxStep ? target : v.positionPct + Math.sign(diff) * maxStep;
  const pos = Number(clamp(nextPos, 0, 100).toFixed(1));
  return {
    ...v,
    cmdOpen: v.kind === 'XVAL' && v.mode === 'AUTO' && !v.manualOnly && autoTargetPct !== null ? target >= 50 : v.cmdOpen,
    targetPct: Number(target.toFixed(1)),
    positionPct: pos,
    openFB: pos >= 95,
    closeFB: pos <= 5,
  };
}

function stepVfd(
  eq: EquipmentUnit,
  autoStart: boolean,
  pidCvPct: number,
  interlockOk: boolean,
  interlockReason: string,
  dt: number
): EquipmentUnit {
  const effectiveMode = eq.remote ? eq.mode : 'MANUAL';
  if (eq.faulted) {
    return {
      ...eq,
      mode: effectiveMode,
      status: 'FAULTED',
      frequencyHz: 0,
      loadPct: 0,
      interlockOk,
      interlockReason,
    };
  }

  const wantRun = eq.remote
    ? effectiveMode === 'AUTO'
      ? autoStart && interlockOk
      : eq.cmdStart && interlockOk
    : eq.status === 'RUNNING'; // Local mode holds current physical state

  let status = eq.status;
  let timer = eq.startTimerSec;
  let freq = eq.frequencyHz;

  if (wantRun) {
    if (status === 'STOPPED' || status === 'STOPPING' || status === 'FAULTED') {
      status = 'STARTING';
      timer = 0;
    }
    if (status === 'STARTING') {
      timer += dt;
      if (timer >= 1.5) {
        status = 'RUNNING';
        timer = 0;
      }
    }
  } else {
    if (status === 'RUNNING' || status === 'STARTING') {
      status = 'STOPPING';
      timer = 0;
    }
    if (status === 'STOPPING') {
      timer += dt;
      if (timer >= 1.0) {
        status = 'STOPPED';
        timer = 0;
      }
    }
  }

  const targetHz =
    status === 'RUNNING'
      ? effectiveMode === 'AUTO'
        ? cvToVfdHz(pidCvPct, true)
        : manualSpToVfdHz(eq.manualSP, true)
      : status === 'STARTING'
      ? 15.0
      : 0.0;

  const rampStep = 14.0 * dt;
  if (Math.abs(targetHz - freq) <= rampStep) freq = targetHz;
  else freq += Math.sign(targetHz - freq) * rampStep;
  freq = Number(clamp(freq, 0, 50).toFixed(2));

  const runHours = status === 'RUNNING' ? Number((eq.runHours + dt / 3600).toFixed(4)) : eq.runHours;
  const loadPct = status === 'RUNNING' ? Number(((freq / 50) * 100).toFixed(1)) : 0;

  return {
    ...eq,
    mode: effectiveMode,
    status,
    startTimerSec: timer,
    frequencyHz: freq,
    loadPct,
    runHours,
    interlockOk,
    interlockReason,
  };
}

export function stepPlantPhysics(prev: PlantState, rawDtSec: number): PlantState {
  if (prev.sandbox.paused) return prev;
  const dt = clamp(rawDtSec * prev.sandbox.timeScale, 0.05, 5.0);
  const simTimeSec = prev.simTimeSec + dt;
  const noiseAmp = (prev.sandbox.noiseAmplitudePct / 100) * 0.012;
  const wave = (phase: number) => Math.sin(simTimeSec * 0.45 + phase) * noiseAmp;

  // 1. Copy mutable maps
  const pids = { ...prev.pids };
  const valves = { ...prev.valves };
  const equipment = { ...prev.equipment };
  const sensors = { ...prev.sensors };

  // 2. Step 3 Siemens PID_Compact loops (100% matching GJS2501-P&ID-PCW-001 & GEX-001!)
  pids.B1F_P601_PID = stepPidLoop(
    pids.B1F_P601_PID,
    sensors.B1F_DPT10601.pv,
    sensors.B1F_DPT10601.faulted,
    dt
  );
  // TCV-10602 PID controlled strictly by TT-10602 (E-601 PCW Outlet Temp per P&ID!)
  pids.B1F_TCV10602_PID = stepPidLoop(
    pids.B1F_TCV10602_PID,
    sensors.B1F_TT10602.pv,
    sensors.B1F_TT10602.faulted,
    dt
  );
  pids.B1F_FA11002A_PID = stepPidLoop(
    pids.B1F_FA11002A_PID,
    sensors.B1F_PIT11003.pv,
    sensors.B1F_PIT11003.faulted,
    dt
  );

  // 3. FC_PCW LAD Sequence for Valves (100% matching GJS2501-P&ID-PCW-001 + COHR2401 B5 PCW!)
  //   - XV-10601: Drain Relief -> Existing Manhole (I-10603: PIT-10601 > 3.5 bar Open, < 2.8 bar Close)
  //   - XV-10602: RO Makeup Water <- DI Room (I-10602: PIT-10601 < 1.5 bar Open, > 2.2 bar Close)
  //   - XV-10603: Min-Flow Supply->Return Bypass #1 (I-10604: P-601 Run & FIT-10601 < 4.0 Open, > 8.0 Close)
  //   - XV-10604: Parallel Supply->Return Bypass #2 (Manual Only)
  const pitSuction = sensors.B1F_PIT10601.pv;
  let xv01Auto: number | null = valves.B1F_XV10601.cmdOpen ? 100 : 0;
  if (pitSuction > 3.5) xv01Auto = 100;
  else if (pitSuction < 2.8) xv01Auto = 0;

  let xv02Auto: number | null = valves.B1F_XV10602.cmdOpen ? 100 : 0;
  if (pitSuction < 1.5) xv02Auto = 100;
  else if (pitSuction > 2.2) xv02Auto = 0;

  let xv03Auto: number | null = valves.B1F_XV10603.cmdOpen ? 100 : 0;
  if (equipment.B1F_P601.status === 'RUNNING' && sensors.B1F_FIT10601.pv < 4.0) xv03Auto = 100;
  else if (sensors.B1F_FIT10601.pv > 8.0 || equipment.B1F_P601.status !== 'RUNNING') xv03Auto = 0;

  valves.B1F_XV10601 = stepValve(valves.B1F_XV10601, xv01Auto, dt);
  valves.B1F_XV10602 = stepValve(valves.B1F_XV10602, xv02Auto, dt);
  valves.B1F_XV10603 = stepValve(valves.B1F_XV10603, xv03Auto, dt);
  valves.B1F_XV10604 = stepValve(valves.B1F_XV10604, null, dt);
  valves.B1F_TCV10602 = stepValve(valves.B1F_TCV10602, pids.B1F_TCV10602_PID.cvPct, dt);

  // 4. Step VFDs (B1F_P601 & B1F_FA11002A)
  const suctionPressOk = sensors.B1F_PIT10601.pv >= 0.4 || sensors.B1F_PIT10601.faulted;
  equipment.B1F_P601 = stepVfd(
    equipment.B1F_P601,
    true, // Exact COHR2401 FC_PCW: AUTO mode runs P-601 unless low-suction trip / fault
    pids.B1F_P601_PID.cvPct,
    suctionPressOk,
    suctionPressOk ? 'Suction Header Press OK · No Fault' : 'Interlock: Low Suction Pressure (<0.4 bar)',
    dt
  );

  equipment.B1F_FA11002A = stepVfd(
    equipment.B1F_FA11002A,
    true, // Exact COHR2401 FC_EXH: AUTO mode commands A_Start
    pids.B1F_FA11002A_PID.cvPct,
    true,
    'Ceiling Duct Clear · Carbon Filter F-11002A OK',
    dt
  );

  // 5. Physical Process Dynamics (Exact P&ID E-601 / P-601 / TK-601 / FA-11002A Physics!)
  const p601Ratio = equipment.B1F_P601.frequencyHz / 50;
  const loadFactor = prev.sandbox.pcwToolLoadPct / 100;
  const bypassFrac =
    (valves.B1F_XV10603.positionPct / 100) * 0.18 +
    (valves.B1F_XV10604.positionPct / 100) * 0.18;

  // FIT-10601: Design 24 m³/h at ~45 Hz; bypass valves add recirculation flow while lowering header DPT
  const targetFlow = clamp(26.5 * p601Ratio * (0.78 + 0.35 * loadFactor + bypassFrac), 0, 40);

  // DPT-10601: P&ID DPC-10601 SET 4.5 BARG (P-601 develops ~5.5 bar shutoff / 4.5 bar @ ~45 Hz)
  const targetDpt = clamp(5.55 * p601Ratio * p601Ratio * (1 - bypassFrac * 0.45), 0, 5.9);

  // PIT-10601: Suction header pressure stabilized by TK-601 expansion tank (~2.15 bar);
  // RO Makeup (XV-10602) raises suction pressure; Drain Relief (XV-10601) relieves pressure to manhole
  const makeupBoost = (valves.B1F_XV10602.positionPct / 100) * 1.9;
  const drainDrop = (valves.B1F_XV10601.positionPct / 100) * 1.6;
  const targetSuctionP = clamp(2.15 + makeupBoost - drainDrop - p601Ratio * 0.08, 0.2, 9.5);

  // E-601 Heat Exchanger (458 kW, CHW 7/12°C, PCW 30/13°C):
  //   TT-10602 = PCW Supply Outlet Temp (controlled to 13°C by TCV-10602)
  //   TT-10601 = PCW Return Header Temp = TT-10602 + ΔT (design 30°C at 100% load)
  const chwTemp = prev.sandbox.chwSupplyTempC; // 7.0 °C nominal
  const tcvFrac = valves.B1F_TCV10602.positionPct / 100;
  const targetSupplyOutT = clamp(
    chwTemp + 6.8 + 13.5 * loadFactor - 15.2 * tcvFrac + (p601Ratio < 0.1 ? 4.5 : 0),
    8.0,
    55.0
  );
  const deltaT = p601Ratio > 0.1
    ? clamp(4.0 + 13.0 * loadFactor / Math.max(0.55, p601Ratio), 2.5, 19.0)
    : 1.0;
  const targetReturnT = clamp(sensors.B1F_TT10602.pv + deltaT, 10.0, 58.0);

  // GEX Ceiling Exhaust Duct (FA-11002A: 73,116 m³/h, ΔP 1700 Pa, Design -2250 PaG):
  //   Higher FA-11002A speed = deeper negative static pressure; Carbon Filter F-11002A clog increases head loss
  const faRatio = equipment.B1F_FA11002A.frequencyHz / 50;
  const clogLoss = 1 - (prev.sandbox.carbonFilterClogPct / 100) * 0.52;
  const targetDuctPa = clamp(-1680 * faRatio * faRatio * clogLoss, -2400, 0);

  const updateSensor = (tag: string, target: number, tauSec: number, phase: number) => {
    const s = sensors[tag];
    if (s.faulted) {
      sensors[tag] = { ...s, alarms: { ...s.alarms, activeLevel: 'FAULT' } };
      return;
    }
    const alpha = clamp(dt / (tauSec + dt), 0.04, 1);
    const nextRaw = s.manualOverride
      ? s.overrideValue
      : s.pv + alpha * (target - s.pv) + wave(phase) * (s.maxRange - s.minRange) * 0.08;
    const pv = Number(clamp(nextRaw, s.minRange, s.maxRange).toFixed(s.decimals));
    const nextS: AnalogSensor = { ...s, pv, lastGoodPv: pv };
    nextS.alarms = { ...s.alarms, activeLevel: evalSensorLevel(nextS) };
    sensors[tag] = nextS;
  };

  updateSensor('B1F_FIT10601', targetFlow, 2.0, 0.2);
  updateSensor('B1F_PIT10601', targetSuctionP, 1.8, 1.1);
  updateSensor('B1F_DPT10601', targetDpt, 1.6, 2.0);
  updateSensor('B1F_TT10602', targetSupplyOutT, 3.8, 3.1);
  updateSensor('B1F_TT10601', targetReturnT, 4.5, 4.0);
  updateSensor('B1F_PIT11003', targetDuctPa, 1.8, 5.2);

  // 6. WinCC 4-State Alarm Evaluation
  let alarms = prev.alarms;
  const nextNumRef = { v: prev.nextAlarmNumber };

  for (const eq of Object.values(equipment)) {
    alarms = syncAlarm(
      alarms,
      nextNumRef,
      simTimeSec,
      eq.tag,
      eq.subsystem,
      eq.faulted ? 'FAULT' : null,
      `${eq.label} — VFD/Motor Hardware Fault`
    );
  }
  for (const v of Object.values(valves)) {
    alarms = syncAlarm(
      alarms,
      nextNumRef,
      simTimeSec,
      v.tag,
      v.subsystem,
      v.faulted ? 'FAULT' : null,
      `${v.label} — Valve Travel / Position Fault`
    );
  }
  for (const s of Object.values(sensors)) {
    const lvl = s.alarms.activeLevel;
    alarms = syncAlarm(
      alarms,
      nextNumRef,
      simTimeSec,
      s.tag,
      s.subsystem,
      lvl === 'NORMAL' ? null : lvl,
      lvl === 'FAULT'
        ? `${s.label} — Analog Sensor Wire Break / Fault`
        : `${s.label} — ${lvl} Limit (${s.pv.toFixed(s.decimals)} ${s.unit})`
    );
  }

  // 7. Rolling Trend Buffer (Sensors + 3-pen PID channels __SP / __CV / __PV for FplPid!)
  const nowStr = formatRealDateTime(new Date()).time;
  const values: Record<string, number> = {};
  for (const s of Object.values(sensors)) {
    values[s.tag] = s.pv;
  }
  values.B1F_P601_HZ = equipment.B1F_P601.frequencyHz;
  values.B1F_FA11002A_HZ = equipment.B1F_FA11002A.frequencyHz;
  values.B1F_TCV10602_POS = valves.B1F_TCV10602.positionPct;
  for (const p of Object.values(pids)) {
    values[`${p.tag}__SP`] = p.sp;
    values[`${p.tag}__CV`] = p.cvPct;
    values[`${p.tag}__PV`] = sensors[p.sensorTag]?.pv ?? p.sp;
  }

  const lastTrend = prev.trends[prev.trends.length - 1];
  const shouldAppendTrend = !lastTrend || simTimeSec - lastTrend.simTimeSec >= 1.0;
  const trends = shouldAppendTrend
    ? [...prev.trends, { simTimeSec, wallMs: Date.now(), timeLabel: nowStr, values }].slice(-240)
    : prev.trends;

  return {
    ...prev,
    simTimeSec,
    nextAlarmNumber: nextNumRef.v,
    equipment,
    valves,
    sensors,
    pids,
    alarms,
    trends,
  };
}
