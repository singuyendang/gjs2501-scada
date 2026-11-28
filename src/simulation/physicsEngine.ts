import type { AlarmEvent, AlarmSeverity, PidLoop, TrendPoint } from '../types/scada';
import type { GjsPlantData } from './initialState';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function approach(current: number, target: number, tauSec: number, dt: number): number {
  const alpha = clamp(dt / Math.max(tauSec, 0.05), 0, 1);
  return current + (target - current) * alpha;
}

function toRaw(pv: number, min: number, max: number): number {
  if (max <= min) return 0;
  return Math.round(clamp((pv - min) / (max - min), 0, 1.05) * 27648);
}

export function stepPid(pid: PidLoop, pv: number, dt: number): PidLoop {
  if (!pid.enabled) {
    return { ...pid, output: pid.outMin };
  }
  const err = pid.reverseActing ? pv - pid.setpoint : pid.setpoint - pv;
  let integral = pid.integral;
  if (pid.ti > 0.1) {
    integral = clamp(integral + pid.kp * (dt / pid.ti) * err, pid.outMin, pid.outMax);
  }
  const output = clamp(pid.kp * err + integral, pid.outMin, pid.outMax);
  return { ...pid, integral, output: Number(output.toFixed(2)) };
}

export function stepPlantPhysics(prev: GjsPlantData, dt: number): GjsPlantData {
  // Deep-enough clone of mutable records
  const vfds = {
    B1F_P601: { ...prev.vfds.B1F_P601 },
    B1F_FA11002A: { ...prev.vfds.B1F_FA11002A },
  };
  const cvals = {
    B1F_TCV10602: { ...prev.cvals.B1F_TCV10602 },
  };
  const xvals = {
    B1F_XV10601: { ...prev.xvals.B1F_XV10601 },
    B1F_XV10602: { ...prev.xvals.B1F_XV10602 },
    B1F_XV10603: { ...prev.xvals.B1F_XV10603 },
    B1F_XV10604: { ...prev.xvals.B1F_XV10604 },
  };
  const sensors = {
    B1F_FIT10601: { ...prev.sensors.B1F_FIT10601 },
    B1F_TT10601: { ...prev.sensors.B1F_TT10601 },
    B1F_PIT10601: { ...prev.sensors.B1F_PIT10601 },
    B1F_TT10602: { ...prev.sensors.B1F_TT10602 },
    B1F_DPT10601: { ...prev.sensors.B1F_DPT10601 },
    B1F_PIT11003: { ...prev.sensors.B1F_PIT11003 },
  };
  const pids = { ...prev.pids };

  // 1. Step PIDs
  const p601 = vfds.B1F_P601;
  const fa = vfds.B1F_FA11002A;
  const tcv = cvals.B1F_TCV10602;

  pids.B1F_P601_PID = stepPid(
    { ...pids.B1F_P601_PID, enabled: prev.pcwSystemEnable && p601.mode === 'AUTO' && p601.cmdStart && !p601.faulted },
    sensors.B1F_DPT10601.pv,
    dt,
  );
  pids.B1F_TCV10602_PID = stepPid(
    { ...pids.B1F_TCV10602_PID, enabled: prev.pcwSystemEnable && tcv.mode === 'AUTO' && !tcv.faulted },
    sensors.B1F_TT10601.pv,
    dt,
  );
  pids.B1F_FA11002A_PID = stepPid(
    { ...pids.B1F_FA11002A_PID, enabled: prev.gexSystemEnable && fa.mode === 'AUTO' && fa.cmdStart && !fa.faulted },
    sensors.B1F_PIT11003.pv,
    dt,
  );

  // 2. High-pressure bypass hysteresis on XV-10601 (>4.5 bar open, <3.8 bar close)
  if (xvals.B1F_XV10601.mode === 'AUTO') {
    if (sensors.B1F_PIT10601.pv >= 4.5) {
      xvals.B1F_XV10601.cmdOpen = true;
      xvals.B1F_XV10601.cmdClose = false;
    } else if (sensors.B1F_PIT10601.pv <= 3.8) {
      xvals.B1F_XV10601.cmdOpen = false;
      xvals.B1F_XV10601.cmdClose = true;
    }
  }
  if (xvals.B1F_XV10602.mode === 'AUTO') {
    xvals.B1F_XV10602.cmdOpen = prev.pcwSystemEnable;
    xvals.B1F_XV10602.cmdClose = !prev.pcwSystemEnable;
  }

  // Update XV limit switch feedbacks
  for (const key of Object.keys(xvals)) {
    const xv = xvals[key as keyof typeof xvals];
    if (!xv.faulted) {
      xv.openFb = xv.cmdOpen;
      xv.closeFb = !xv.cmdOpen;
    }
  }

  // 3. Step P-601 PCW Pump VFD (single-coil STT_STP, 15..50 Hz clamp)
  p601.interlock = sensors.B1F_PIT10601.pv >= sensors.B1F_PIT10601.hhSp;
  if (p601.hwFault) p601.faulted = true;
  if (!prev.pcwSystemEnable || p601.faulted || p601.interlock) {
    p601.cmdStart = false;
  } else if (p601.mode === 'AUTO' && p601.remote) {
    p601.cmdStart = true;
  }
  p601.autoSpHz = pids.B1F_P601_PID.output;
  const p601RawTarget = p601.mode === 'AUTO' ? p601.autoSpHz : p601.manualSpHz;
  p601.activeSpHz = p601.cmdStart ? clamp(p601RawTarget, p601.minHz, p601.maxHz) : 0;
  p601.runFb = p601.cmdStart && !p601.faulted;
  p601.freqFbHz = Number(approach(p601.freqFbHz, p601.activeSpHz, 2.5, dt).toFixed(2));
  if (p601.runFb) {
    p601.runHours = Number((p601.runHours + dt / 3600).toFixed(4));
  }
  const pRatio = p601.freqFbHz / 50;
  p601.powerKw = p601.runFb ? Number((7.5 * Math.pow(pRatio, 2.7) + 0.4).toFixed(2)) : 0;

  // 4. Step TCV-10602 Modulating Valve
  tcv.autoSpPct = pids.B1F_TCV10602_PID.output;
  tcv.activeSpPct = prev.pcwSystemEnable && !tcv.faulted
    ? clamp(tcv.mode === 'AUTO' ? tcv.autoSpPct : tcv.manualSpPct, 0, 100)
    : 0;
  tcv.pvPct = Number(approach(tcv.pvPct, tcv.activeSpPct, 3.0, dt).toFixed(1));

  // 5. PCW Fluid & Thermal Physics (E-601 458 kW, P-601 24 m3/h @ 40mH2O)
  const mainOpenFactor = xvals.B1F_XV10602.openFb ? 1.0 : 0.12;
  const bypassRelief = xvals.B1F_XV10601.openFb ? 0.82 : 1.0;
  const targetFlow = p601.runFb ? 28.5 * pRatio * mainOpenFactor : 0;
  const targetDpt = p601.runFb ? 4.2 * Math.pow(pRatio, 1.85) * bypassRelief * (xvals.B1F_XV10602.openFb ? 1.0 : 1.25) : 0.05;
  const targetPit = p601.runFb ? targetDpt + 0.92 : 0.85; // static head from TK-601

  sensors.B1F_FIT10601.pv = Number(approach(sensors.B1F_FIT10601.pv, targetFlow, 2.5, dt).toFixed(2));
  sensors.B1F_DPT10601.pv = Number(approach(sensors.B1F_DPT10601.pv, targetDpt, 2.2, dt).toFixed(2));
  sensors.B1F_PIT10601.pv = Number(approach(sensors.B1F_PIT10601.pv, targetPit, 2.2, dt).toFixed(2));

  // Heat Exchanger E-601 outlet temp (TT-10601) & return temp (TT-10602)
  const loadDeltaT = 3.5 + (prev.pcwHeatLoadPct / 100) * 11.5; // up to ~15°C rise across factory tools
  const coolingEffectiveness = (tcv.pvPct / 100) * 0.82;
  const targetReturnT = clamp(sensors.B1F_TT10601.pv + (p601.runFb ? loadDeltaT * (22 / Math.max(sensors.B1F_FIT10601.pv, 6)) : 1.5), 14, 48);
  const targetSupplyT = clamp(
    targetReturnT - coolingEffectiveness * (targetReturnT - prev.chwsTempC),
    prev.chwsTempC + 2.5,
    42,
  );
  sensors.B1F_TT10602.pv = Number(approach(sensors.B1F_TT10602.pv, targetReturnT, 6.0, dt).toFixed(2));
  sensors.B1F_TT10601.pv = Number(approach(sensors.B1F_TT10601.pv, targetSupplyT, 5.0, dt).toFixed(2));

  // Expansion tank TK-601 level (make-up XV-10603 raises level, drain XV-10604 lowers)
  let tankLevelPct = prev.tankLevelPct;
  if (xvals.B1F_XV10603.openFb) tankLevelPct += 1.2 * dt;
  if (xvals.B1F_XV10604.openFb) tankLevelPct -= 1.5 * dt;
  tankLevelPct = Number(clamp(tankLevelPct, 10, 98).toFixed(1));

  // 6. Step FA-11002A Exhaust Fan VFD (73,116 m3/h @ -1700 Pa)
  fa.interlock = sensors.B1F_PIT11003.pv <= sensors.B1F_PIT11003.llSp;
  if (fa.hwFault) fa.faulted = true;
  if (!prev.gexSystemEnable || fa.faulted || fa.interlock) {
    fa.cmdStart = false;
  } else if (fa.mode === 'AUTO' && fa.remote) {
    fa.cmdStart = true;
  }
  fa.autoSpHz = pids.B1F_FA11002A_PID.output;
  const faRawTarget = fa.mode === 'AUTO' ? fa.autoSpHz : fa.manualSpHz;
  fa.activeSpHz = fa.cmdStart ? clamp(faRawTarget, fa.minHz, fa.maxHz) : 0;
  fa.runFb = fa.cmdStart && !fa.faulted;
  fa.freqFbHz = Number(approach(fa.freqFbHz, fa.activeSpHz, 3.0, dt).toFixed(2));
  if (fa.runFb) {
    fa.runHours = Number((fa.runHours + dt / 3600).toFixed(4));
  }
  const fRatio = fa.freqFbHz / 50;
  fa.powerKw = fa.runFb ? Number((45.0 * Math.pow(fRatio, 2.8) + 1.2).toFixed(2)) : 0;

  // GEX Duct Negative Pressure PIT-11003 & Carbon Filter F-11002A pressure drop DPG-11005
  const filterResistance = 1 + (prev.gexFilterClogPct / 100) * 0.65;
  const targetDuctPa = fa.runFb ? -1680 * Math.pow(fRatio, 1.92) / (0.85 + 0.25 * filterResistance) : -15;
  sensors.B1F_PIT11003.pv = Number(approach(sensors.B1F_PIT11003.pv, targetDuctPa, 2.5, dt).toFixed(0));
  const dpg11005Pa = fa.runFb ? Math.round(520 * Math.pow(fRatio, 1.8) * filterResistance) : 0;
  const pg11006Pa = Math.round(sensors.B1F_PIT11003.pv - dpg11005Pa * 0.55);

  // Sync raw 0..27648 values
  for (const s of Object.values(sensors)) {
    s.rawValue = toRaw(s.pv, s.minRange, s.maxRange);
  }

  return {
    ...prev,
    vfds,
    cvals,
    xvals,
    sensors,
    pids,
    tankLevelPct,
    dpg11005Pa,
    pg11006Pa,
  };
}

export function evaluateAlarms(plant: GjsPlantData, prevAlarms: AlarmEvent[], now: number): AlarmEvent[] {
  interface ActiveCond {
    key: string;
    number: number;
    system: 'PCW' | 'GEX';
    tag: string;
    severity: AlarmSeverity;
    message: string;
  }

  const active: ActiveCond[] = [];

  // Equipment faults
  if (plant.vfds.B1F_P601.faulted) {
    active.push({ key: 'B1F_P601:FAULT', number: 1001, system: 'PCW', tag: 'B1F_P601', severity: 'FAULT', message: 'P-601 PCW Pump VFD Hardware Fault' });
  }
  if (plant.vfds.B1F_FA11002A.faulted) {
    active.push({ key: 'B1F_FA11002A:FAULT', number: 2001, system: 'GEX', tag: 'B1F_FA11002A', severity: 'FAULT', message: 'FA-11002A Exhaust Fan VFD Hardware Fault' });
  }
  if (plant.cvals.B1F_TCV10602.faulted) {
    active.push({ key: 'B1F_TCV10602:FAULT', number: 1002, system: 'PCW', tag: 'B1F_TCV10602', severity: 'FAULT', message: 'TCV-10602 Modulating Valve Fault' });
  }
  Object.values(plant.xvals).forEach((xv, idx) => {
    if (xv.faulted) {
      active.push({ key: `${xv.tag}:FAULT`, number: 1010 + idx, system: 'PCW', tag: xv.tag, severity: 'FAULT', message: `${xv.label} Valve Limit Switch Fault` });
    }
  });

  // Analog sensor HH/H/L/LL thresholds
  Object.values(plant.sensors).forEach((s, idx) => {
    const baseNum = s.system === 'PCW' ? 1100 + idx * 10 : 2100 + idx * 10;
    if (s.pv >= s.hhSp) {
      active.push({ key: `${s.tag}:HHA`, number: baseNum + 1, system: s.system, tag: s.tag, severity: 'HHA', message: `${s.label} High-High Alarm (${s.pv} ${s.unit} >= ${s.hhSp})` });
    } else if (s.pv >= s.hSp) {
      active.push({ key: `${s.tag}:HA`, number: baseNum + 2, system: s.system, tag: s.tag, severity: 'HA', message: `${s.label} High Warning (${s.pv} ${s.unit} >= ${s.hSp})` });
    } else if (s.pv <= s.llSp) {
      active.push({ key: `${s.tag}:LLA`, number: baseNum + 3, system: s.system, tag: s.tag, severity: 'LLA', message: `${s.label} Low-Low Alarm (${s.pv} ${s.unit} <= ${s.llSp})` });
    } else if (s.pv <= s.lSp) {
      active.push({ key: `${s.tag}:LA`, number: baseNum + 4, system: s.system, tag: s.tag, severity: 'LA', message: `${s.label} Low Warning (${s.pv} ${s.unit} <= ${s.lSp})` });
    }
  });

  const activeMap = new Map(active.map((a) => [a.key, a]));
  const updated: AlarmEvent[] = prevAlarms.map((al) => {
    const key = `${al.tag}:${al.severity}`;
    const stillActive = activeMap.has(key);
    if (!stillActive && (al.state === 'CAME_IN' || al.state === 'CAME_IN_ACK')) {
      return {
        ...al,
        state: al.state === 'CAME_IN_ACK' ? 'WENT_OUT_ACK' : 'WENT_OUT',
        wentOutAt: now,
      };
    }
    return al;
  });

  for (const cond of active) {
    const alreadyOpen = updated.some(
      (a) => a.tag === cond.tag && a.severity === cond.severity && (a.state === 'CAME_IN' || a.state === 'CAME_IN_ACK'),
    );
    if (!alreadyOpen) {
      updated.unshift({
        id: `${cond.key}-${now}`,
        number: cond.number,
        system: cond.system,
        tag: cond.tag,
        severity: cond.severity,
        state: 'CAME_IN',
        message: cond.message,
        cameInAt: now,
      });
    }
  }

  return updated.slice(0, 200);
}

export function createTrendPoint(plant: GjsPlantData, ts: number): TrendPoint {
  return {
    ts,
    B1F_FIT10601: plant.sensors.B1F_FIT10601.pv,
    B1F_TT10601: plant.sensors.B1F_TT10601.pv,
    B1F_TT10602: plant.sensors.B1F_TT10602.pv,
    B1F_PIT10601: plant.sensors.B1F_PIT10601.pv,
    B1F_DPT10601: plant.sensors.B1F_DPT10601.pv,
    B1F_P601_Hz: plant.vfds.B1F_P601.freqFbHz,
    B1F_TCV10602_PV: plant.cvals.B1F_TCV10602.pvPct,
    B1F_PIT11003: plant.sensors.B1F_PIT11003.pv,
    B1F_FA11002A_Hz: plant.vfds.B1F_FA11002A.freqFbHz,
  };
}
