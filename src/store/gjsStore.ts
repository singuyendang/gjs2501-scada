import { create } from 'zustand';
import type {
  AlarmEvent,
  AuditEntry,
  DataSourceMode,
  OperatingMode,
  PlcHealth,
  ScreenId,
  TrendPoint,
} from '../types/scada';
import { createInitialPlantData, type GjsPlantData } from '../simulation/initialState.ts';
import { createTrendPoint, evaluateAlarms, stepPlantPhysics } from '../simulation/physicsEngine.ts';

interface GjsStoreState {
  screen: ScreenId;
  sourceMode: DataSourceMode;
  simPaused: boolean;
  simSpeed: number;
  selectedTag: string | null;
  currentUser: { username: string; role: 'Administrator' | 'Operator' };
  plant: GjsPlantData;
  alarms: AlarmEvent[];
  trends: TrendPoint[];
  auditLog: AuditEntry[];
  plcHealth: PlcHealth;

  setScreen: (screen: ScreenId) => void;
  setSourceMode: (mode: DataSourceMode) => void;
  togglePause: () => void;
  setSimSpeed: (speed: number) => void;
  openFaceplate: (tag: string | null) => void;
  tickSimulation: (dtSec: number) => void;

  // Equipment commands
  setVfdMode: (tag: string, mode: OperatingMode) => void;
  setVfdStart: (tag: string, start: boolean) => void;
  setVfdManualHz: (tag: string, hz: number) => void;
  setVfdRemote: (tag: string, remote: boolean) => void;
  setVfdFaultInject: (tag: string, fault: boolean) => void;
  clearVfdFault: (tag: string) => void;

  setCvalMode: (tag: string, mode: OperatingMode) => void;
  setCvalManualPct: (tag: string, pct: number) => void;

  setXvalMode: (tag: string, mode: OperatingMode) => void;
  setXvalCmd: (tag: string, open: boolean) => void;

  setPidSetpoint: (pidTag: string, sp: number) => void;
  setPidTuning: (pidTag: string, kp: number, ti: number) => void;

  setProcessDisturbance: (field: 'pcwHeatLoadPct' | 'gexFilterClogPct' | 'chwsTempC', value: number) => void;
  setSystemEnable: (system: 'PCW' | 'GEX', enabled: boolean) => void;

  ackAlarm: (id: string) => void;
  ackAllAlarms: () => void;
  applyPlcSnapshot: (snapshot: Partial<GjsPlantData>, health: PlcHealth) => void;
  setPlcHealth: (health: PlcHealth) => void;
}

const initialPlant = createInitialPlantData();
const nowInit = Date.now();
const seedTrends: TrendPoint[] = Array.from({ length: 40 }, (_, i) => {
  const ts = nowInit - (39 - i) * 2000;
  const wave = Math.sin(i * 0.25) * 0.15;
  return {
    ...createTrendPoint(initialPlant, ts),
    B1F_TT10601: Number((18.0 + wave).toFixed(2)),
    B1F_DPT10601: Number((2.5 + wave * 0.2).toFixed(2)),
    B1F_PIT11003: Math.round(-950 + wave * 25),
  };
});

function makeAudit(
  state: GjsStoreState,
  tag: string,
  action: string,
  value: string,
): AuditEntry[] {
  const entry: AuditEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ts: Date.now(),
    user: state.currentUser.username,
    role: state.currentUser.role,
    tag,
    action,
    value,
    source: state.sourceMode,
  };
  return [entry, ...state.auditLog].slice(0, 150);
}

export const useGjsStore = create<GjsStoreState>((set) => ({
  screen: 'overview',
  sourceMode: 'SIM',
  simPaused: false,
  simSpeed: 1,
  selectedTag: null,
  currentUser: { username: 'Fujicac', role: 'Administrator' },
  plant: initialPlant,
  alarms: [],
  trends: seedTrends,
  auditLog: [
    {
      id: 'init-1',
      ts: nowInit,
      user: 'System',
      role: 'Administrator',
      tag: 'GJS2501',
      action: 'SESSION_INIT',
      value: 'SIM Digital Twin Ready (CPU 1217C · PCW + GEX)',
      source: 'SIM',
    },
  ],
  plcHealth: {
    connected: false,
    endpoint: 'opc.tcp://192.168.10.21:4840',
    latencyMs: 0,
    cpuModel: 'SIMATIC S7-1217C DC/DC/DC (6ES7 217-1AG40-0XB0)',
    lastError: 'Local Gateway offline (running standalone SIM mode)',
  },

  setScreen: (screen) => set({ screen }),
  setSourceMode: (sourceMode) =>
    set((s) => ({
      sourceMode,
      auditLog: makeAudit(s, 'GATEWAY', 'SOURCE_MODE', sourceMode),
    })),
  togglePause: () => set((s) => ({ simPaused: !s.simPaused })),
  setSimSpeed: (simSpeed) => set({ simSpeed }),
  openFaceplate: (tag) =>
    set((s) => {
      if (tag && s.plant.vfds[tag] && !s.plant.vfds[tag].remote) {
        // Still allow opening if we want remote/local toggle? Match COHR2401: allow toggle from faceplate OR block?
        // On Mobile + PC, we show Local overlay on P&ID AND allow clicking a dedicated Remote/Local pill or opening faceplate in read-only Local mode!
        return { selectedTag: tag };
      }
      return { selectedTag: tag };
    }),

  tickSimulation: (dtSec) =>
    set((s) => {
      if (s.sourceMode !== 'SIM' || s.simPaused) return s;
      const nextPlant = stepPlantPhysics(s.plant, dtSec * s.simSpeed);
      const now = Date.now();
      const nextAlarms = evaluateAlarms(nextPlant, s.alarms, now);
      const lastTs = s.trends[s.trends.length - 1]?.ts ?? 0;
      const nextTrends =
        now - lastTs >= 1000
          ? [...s.trends.slice(-179), createTrendPoint(nextPlant, now)]
          : s.trends;
      return { plant: nextPlant, alarms: nextAlarms, trends: nextTrends };
    }),

  setVfdMode: (tag, mode) =>
    set((s) => {
      const cur = s.plant.vfds[tag];
      if (!cur || !cur.remote) return s;
      return {
        plant: { ...s.plant, vfds: { ...s.plant.vfds, [tag]: { ...cur, mode } } },
        auditLog: makeAudit(s, tag, 'MODE', mode),
      };
    }),

  setVfdStart: (tag, start) =>
    set((s) => {
      const cur = s.plant.vfds[tag];
      if (!cur || !cur.remote || cur.mode !== 'MANUAL') return s;
      return {
        plant: { ...s.plant, vfds: { ...s.plant.vfds, [tag]: { ...cur, cmdStart: start } } },
        auditLog: makeAudit(s, tag, 'CMD_START', start ? 'START' : 'STOP'),
      };
    }),

  setVfdManualHz: (tag, hz) =>
    set((s) => {
      const cur = s.plant.vfds[tag];
      if (!cur || !cur.remote) return s;
      const clamped = Math.max(cur.minHz, Math.min(cur.maxHz, hz));
      return {
        plant: { ...s.plant, vfds: { ...s.plant.vfds, [tag]: { ...cur, manualSpHz: clamped } } },
        auditLog: makeAudit(s, tag, 'MANUAL_SP_HZ', `${clamped.toFixed(1)} Hz`),
      };
    }),

  setVfdRemote: (tag, remote) =>
    set((s) => {
      const cur = s.plant.vfds[tag];
      if (!cur) return s;
      return {
        plant: {
          ...s.plant,
          vfds: {
            ...s.plant.vfds,
            [tag]: { ...cur, remote, mode: remote ? cur.mode : 'MANUAL' },
          },
        },
        auditLog: makeAudit(s, tag, 'SELECTOR_REM', remote ? 'REMOTE' : 'LOCAL'),
      };
    }),

  setVfdFaultInject: (tag, fault) =>
    set((s) => {
      const cur = s.plant.vfds[tag];
      if (!cur) return s;
      return {
        plant: {
          ...s.plant,
          vfds: {
            ...s.plant.vfds,
            [tag]: { ...cur, hwFault: fault, faulted: fault ? true : cur.faulted },
          },
        },
        auditLog: makeAudit(s, tag, 'HIL_FAULT_INJECT', fault ? 'FAULT_ON' : 'FAULT_OFF'),
      };
    }),

  clearVfdFault: (tag) =>
    set((s) => {
      const cur = s.plant.vfds[tag];
      if (!cur) return s;
      return {
        plant: {
          ...s.plant,
          vfds: {
            ...s.plant.vfds,
            [tag]: { ...cur, hwFault: false, faulted: false },
          },
        },
        auditLog: makeAudit(s, tag, 'CLEAR_FAULT', 'RESET'),
      };
    }),

  setCvalMode: (tag, mode) =>
    set((s) => {
      const cur = s.plant.cvals[tag];
      if (!cur) return s;
      return {
        plant: { ...s.plant, cvals: { ...s.plant.cvals, [tag]: { ...cur, mode } } },
        auditLog: makeAudit(s, tag, 'MODE', mode),
      };
    }),

  setCvalManualPct: (tag, pct) =>
    set((s) => {
      const cur = s.plant.cvals[tag];
      if (!cur) return s;
      const clamped = Math.max(0, Math.min(100, pct));
      return {
        plant: { ...s.plant, cvals: { ...s.plant.cvals, [tag]: { ...cur, manualSpPct: clamped } } },
        auditLog: makeAudit(s, tag, 'MANUAL_OPEN_PCT', `${clamped.toFixed(1)}%`),
      };
    }),

  setXvalMode: (tag, mode) =>
    set((s) => {
      const cur = s.plant.xvals[tag];
      if (!cur || cur.manualOnly) return s;
      return {
        plant: { ...s.plant, xvals: { ...s.plant.xvals, [tag]: { ...cur, mode } } },
        auditLog: makeAudit(s, tag, 'MODE', mode),
      };
    }),

  setXvalCmd: (tag, open) =>
    set((s) => {
      const cur = s.plant.xvals[tag];
      if (!cur || cur.mode !== 'MANUAL') return s;
      return {
        plant: {
          ...s.plant,
          xvals: {
            ...s.plant.xvals,
            [tag]: { ...cur, cmdOpen: open, cmdClose: !open, openFb: open, closeFb: !open },
          },
        },
        auditLog: makeAudit(s, tag, 'VALVE_CMD', open ? 'OPEN' : 'CLOSE'),
      };
    }),

  setPidSetpoint: (pidTag, sp) =>
    set((s) => {
      const cur = s.plant.pids[pidTag];
      if (!cur) return s;
      const clamped = Math.max(cur.spMin, Math.min(cur.spMax, sp));
      return {
        plant: { ...s.plant, pids: { ...s.plant.pids, [pidTag]: { ...cur, setpoint: clamped } } },
        auditLog: makeAudit(s, pidTag, 'PID_SP', `${clamped} ${cur.unit}`),
      };
    }),

  setPidTuning: (pidTag, kp, ti) =>
    set((s) => {
      const cur = s.plant.pids[pidTag];
      if (!cur) return s;
      return {
        plant: { ...s.plant, pids: { ...s.plant.pids, [pidTag]: { ...cur, kp, ti } } },
        auditLog: makeAudit(s, pidTag, 'PID_TUNE', `Kp=${kp}, Ti=${ti}s`),
      };
    }),

  setProcessDisturbance: (field, value) =>
    set((s) => ({
      plant: { ...s.plant, [field]: value },
    })),

  setSystemEnable: (system, enabled) =>
    set((s) => ({
      plant:
        system === 'PCW'
          ? { ...s.plant, pcwSystemEnable: enabled }
          : { ...s.plant, gexSystemEnable: enabled },
      auditLog: makeAudit(s, `${system}_SYS`, 'ENABLE', enabled ? 'ON' : 'OFF'),
    })),

  ackAlarm: (id) =>
    set((s) => {
      const now = Date.now();
      return {
        alarms: s.alarms.map((a) => {
          if (a.id !== id) return a;
          if (a.state === 'CAME_IN') return { ...a, state: 'CAME_IN_ACK', ackAt: now, ackBy: s.currentUser.username };
          if (a.state === 'WENT_OUT') return { ...a, state: 'WENT_OUT_ACK', ackAt: now, ackBy: s.currentUser.username };
          return a;
        }),
      };
    }),

  ackAllAlarms: () =>
    set((s) => {
      const now = Date.now();
      return {
        alarms: s.alarms.map((a) => {
          if (a.state === 'CAME_IN') return { ...a, state: 'CAME_IN_ACK', ackAt: now, ackBy: s.currentUser.username };
          if (a.state === 'WENT_OUT') return { ...a, state: 'WENT_OUT_ACK', ackAt: now, ackBy: s.currentUser.username };
          return a;
        }),
        auditLog: makeAudit(s, 'ALARMS', 'ACK_ALL', 'Acknowledged all active alarms'),
      };
    }),

  applyPlcSnapshot: (snapshot, health) =>
    set((s) => {
      const merged: GjsPlantData = {
        ...s.plant,
        ...snapshot,
        vfds: { ...s.plant.vfds, ...(snapshot.vfds ?? {}) },
        cvals: { ...s.plant.cvals, ...(snapshot.cvals ?? {}) },
        xvals: { ...s.plant.xvals, ...(snapshot.xvals ?? {}) },
        sensors: { ...s.plant.sensors, ...(snapshot.sensors ?? {}) },
        pids: { ...s.plant.pids, ...(snapshot.pids ?? {}) },
      };
      const now = Date.now();
      return {
        plant: merged,
        plcHealth: health,
        alarms: evaluateAlarms(merged, s.alarms, now),
        trends: [...s.trends.slice(-179), createTrendPoint(merged, now)],
      };
    }),

  setPlcHealth: (plcHealth) => set({ plcHealth }),
}));
