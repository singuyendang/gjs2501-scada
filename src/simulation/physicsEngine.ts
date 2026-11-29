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
  const noiseAmp = (prev.sandbox.noiseAmplitudePct / 100) * 0.015;
  const wave = (phase: number) => Math.sin(simTimeSec * 0.45 + phase) * noiseAmp;

  // 1. Copy mutable maps
  const pids = { ...prev.pids };
  const valves = { ...prev.valves };
  const equipment = { ...prev.equipment };
  const sensors = { ...prev.sensors };

  // 2. Step 3 Siemens PID_Compact loops
  pids.B1F_P601_PID = stepPidLoop(
    pids.B1F_P601_PID,
    sensors.B1F_DPT10601.pv,
    sensors.B1F_DPT10601.faulted,
    dt
  );
  pids.B1F_TCV10602_PID = stepPidLoop(
    pids.B1F_TCV10602_PID,
    sensors.B1F_TT10601.pv,
    sensors.B1F_TT10601.faulted,
    dt
  );
  pids.B1F_FA11002A_PID = stepPidLoop(
    pids.B1F_FA11002A_PID,
    sensors.B1F_PIT11003.pv,
    sensors.B1F_PIT11003.faulted,
    dt
  );

  // 3. FC_PCW LAD Sequence for Valves (XV-10601 high pressure bypass, XV-10602 main header, XV-10603/04 manual-only)
  const pitSupply = sensors.B1F_PIT10601.pv;
  let xv01Auto: number | null = valves.B1F_XV10601.cmdOpen ? 100 : 0;
  if (pitSupply > 4.5) xv01Auto = 100;
  else if (pitSupply < 3.8) xv01Auto = 0;

  const p601AutoMode = equipment.B1F_P601.mode === 'AUTO';
  const xv02Auto = p601AutoMode ? 100 : 0;

  valves.B1F_XV10601 = stepValve(valves.B1F_XV10601, xv01Auto, dt);
  valves.B1F_XV10602 = stepValve(valves.B1F_XV10602, xv02Auto, dt);
  valves.B1F_XV10603 = stepValve(valves.B1F_XV10603, null, dt);
  valves.B1F_XV10604 = stepValve(valves.B1F_XV10604, null, dt);
  valves.B1F_TCV10602 = stepValve(valves.B1F_TCV10602, pids.B1F_TCV10602_PID.cvPct, dt);

  // 4. Step VFDs (B1F_P601 & B1F_FA11002A)
  const pcwFlowPathOpen = valves.B1F_XV10602.positionPct > 20 || valves.B1F_XV10601.positionPct > 20;
  equipment.B1F_P601 = stepVfd(
    equipment.B1F_P601,
    pcwFlowPathOpen,
    pids.B1F_P601_PID.cvPct,
    pcwFlowPathOpen,
    pcwFlowPathOpen ? 'XV-10602 Main Header Open · Permissive OK' : 'Interlock: Open XV-10602 or XV-10601 first',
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

  // 5. Physical Process Dynamics (Floor 1 PCW Skid + Ceiling GEX Duct)
  const p601Ratio = equipment.B1F_P601.frequencyHz / 50;
  const branchOpenFactor =
    0.55 +
    (valves.B1F_XV10602.positionPct / 100) * 0.45 +
    (valves.B1F_XV10603.positionPct / 100) * 0.12 +
    (valves.B1F_XV10604.positionPct / 100) * 0.12;
  const bypassRelief = (valves.B1F_XV10601.positionPct / 100) * 0.65;

  const targetFlow = clamp(24.5 * p601Ratio * branchOpenFactor, 0, 30);
  const targetSupplyP = clamp(0.6 + 4.9 * p601Ratio * p601Ratio - bypassRelief, 0.2, 9.5);
  const targetDpt = clamp(4.2 * p601Ratio * p601Ratio * (1 - bypassRelief * 0.35), 0, 5.8);

  const loadFactor = prev.sandbox.pcwToolLoadPct / 100;
  const deltaT = p601Ratio > 0.1 ? clamp(2.0 + 4.8 * loadFactor / Math.max(0.45, p601Ratio), 1.5, 9.0) : 0.8;
  const chwTemp = prev.sandbox.chwSupplyTempC;
  const tcvFrac = valves.B1F_TCV10602.positionPct / 100;
  const heatBalanceSupplyT = clamp(
    chwTemp + 6.0 + 14.5 * loadFactor - 12.2 * tcvFrac + (p601Ratio < 0.1 ? 3.5 : 0),
    10.0,
    46.0
  );
  const targetReturnT = clamp(sensors.B1F_TT10601.pv + deltaT, 12.0, 48.0);

  // GEX Ceiling Exhaust Duct negative static pressure (-Pa): higher FA-11002A speed = deeper negative pressure; filter clog reduces pull
  const faRatio = equipment.B1F_FA11002A.frequencyHz / 50;
  const clogLoss = 1 - (prev.sandbox.carbonFilterClogPct / 100) * 0.38;
  const targetDuctPa = clamp(-680 * faRatio * faRatio * clogLoss, -950, 0);

  const updateSensor = (tag: string, target: number, tauSec: number, phase: number) => {
    const s = sensors[tag];
    if (s.faulted) {
      sensors[tag] = { ...s, alarms: { ...s.alarms, activeLevel: 'FAULT' } };
      return;
    }
    const alpha = clamp(dt / (tauSec + dt), 0.04, 1);
    const nextRaw = s.manualOverride
      ? s.overrideValue
      : s.pv + alpha * (target - s.pv) + wave(phase) * (s.maxRange - s.minRange) * 0.12;
    const pv = Number(clamp(nextRaw, s.minRange, s.maxRange).toFixed(s.decimals));
    const nextS: AnalogSensor = { ...s, pv, lastGoodPv: pv };
    nextS.alarms = { ...s.alarms, activeLevel: evalSensorLevel(nextS) };
    sensors[tag] = nextS;
  };

  updateSensor('B1F_FIT10601', targetFlow, 2.2, 0.2);
  updateSensor('B1F_PIT10601', targetSupplyP, 1.8, 1.1);
  updateSensor('B1F_DPT10601', targetDpt, 1.6, 2.0);
  updateSensor('B1F_TT10601', heatBalanceSupplyT, 4.5, 3.1);
  updateSensor('B1F_TT10602', targetReturnT, 5.0, 4.0);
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
