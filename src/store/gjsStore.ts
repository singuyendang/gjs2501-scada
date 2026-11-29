import { create } from 'zustand';
import type {
  ControlMode,
  DataSourceMode,
  FaceplateType,
  GjsScreenId,
  OpenFaceplate,
  PIDLoop,
  PlantState,
  PlcHealthStatus,
  SandboxControls,
  SensorAlarmConfig,
} from '../types/scada.ts';
import { createInitialPlantState } from '../simulation/initialState.ts';
import { stepPlantPhysics } from '../simulation/physicsEngine.ts';
import { clamp, VFD_MAX_HZ, VFD_MIN_HZ } from '../simulation/pid.ts';
import { sendHilInput, sendPlcCommand } from '../services/plcGateway.ts';
import { useAuthStore } from './authStore.ts';

export interface LocatedTarget {
  screen: GjsScreenId;
  tag: string;
  label: string;
  faceplateType: FaceplateType;
  faceplateTitle: string;
  ts?: number;
}

interface GjsStore {
  plant: PlantState;
  activeScreen: GjsScreenId;
  sandboxOpen: boolean;
  openFaceplates: OpenFaceplate[];
  nextZ: number;
  locatedTarget: LocatedTarget | null;
  dataSource: DataSourceMode;
  plcStatus: PlcHealthStatus;

  setActiveScreen: (screen: GjsScreenId) => void;
  setSandboxOpen: (open: boolean) => void;
  setDataSource: (mode: DataSourceMode) => void;
  setPlcStatus: (patch: Partial<PlcHealthStatus>) => void;
  applyPlcSnapshot: (snap: {
    sensors?: Record<string, { pv?: number; faulted?: boolean }>;
    equipment?: Record<string, { mode?: boolean; remote?: boolean; frequencyHz?: number; manualSP?: number; statusCode?: number; faulted?: boolean }>;
    valves?: Record<string, { mode?: boolean; positionPct?: number; targetPct?: number; statusCode?: number; faulted?: boolean }>;
    pids?: Record<string, { sp?: number; cvPct?: number }>;
  }) => void;

  tick: (dtSec: number) => void;
  resetPlant: () => void;
  updateSandbox: (patch: Partial<SandboxControls>) => void;

  openFaceplate: (type: FaceplateType, targetTag: string, title: string) => void;
  closeFaceplate: (id: string) => void;
  focusFaceplate: (id: string) => void;
  moveFaceplate: (id: string, x: number, y: number) => void;
  locateAndNavigate: (target: LocatedTarget) => void;

  setEquipmentMode: (tag: string, mode: ControlMode) => void;
  setEquipmentRemote: (tag: string, remote: boolean) => void;
  commandEquipment: (tag: string, cmd: 'START' | 'STOP') => void;
  setEquipmentManualSP: (tag: string, spHz: number) => void;
  setEquipmentFault: (tag: string, faulted: boolean) => void;
  clearEquipmentFault: (tag: string) => void;

  commandValve: (
    tag: string,
    patch: { mode?: ControlMode; cmdOpen?: boolean; targetPct?: number; faulted?: boolean }
  ) => void;

  updatePid: (
    pidTag: string,
    patch: Partial<Pick<PIDLoop, 'sp' | 'kp' | 'ki' | 'kd' | 'autoOutMinPct' | 'autoOutMaxPct'>> & { reset?: boolean }
  ) => void;

  updateSensorAlarmLimits: (tag: string, patch: Partial<SensorAlarmConfig>) => void;
  setSensorOverride: (tag: string, manualOverride: boolean, overrideValue?: number) => void;
  setSensorFault: (tag: string, faulted: boolean) => void;

  acknowledgeAlarm: (id: string) => void;
  acknowledgeAllAlarms: () => void;
  clearAllFaults: () => void;
}

function nowTimeStr(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

function appendAudit(plant: PlantState, tag: string, action: string): PlantState {
  const user = useAuthStore.getState().user?.displayName ?? 'Operator';
  return {
    ...plant,
    auditLog: [
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, time: nowTimeStr(), user, tag, action },
      ...plant.auditLog,
    ].slice(0, 200),
  };
}

export const useGjsStore = create<GjsStore>((set, get) => ({
  plant: createInitialPlantState(),
  activeScreen: 'gjs_pcw',
  sandboxOpen: false,
  openFaceplates: [],
  nextZ: 50,
  locatedTarget: null,
  dataSource: 'SIMULATION',
  plcStatus: {
    gatewayOnline: false,
    plcConnected: false,
    endpoint: 'opc.tcp://192.168.10.21:4840',
    latencyMs: 0,
    cpuModel: 'SIMATIC S7-1217C DC/DC/DC (6ES7 217-1AG40-0XB0)',
    lastError: 'Simulation Mode active (start local OPC UA Gateway :3002 for PLC Live)',
  },

  setActiveScreen: (screen) => set({ activeScreen: screen }),
  setSandboxOpen: (open) => set({ sandboxOpen: open }),
  setDataSource: (mode) => set({ dataSource: mode }),
  setPlcStatus: (patch) => set((s) => ({ plcStatus: { ...s.plcStatus, ...patch } })),
  applyPlcSnapshot: (snap) =>
    set((s) => {
      if (s.dataSource !== 'PLC_LIVE') return s;
      const nextSensors = { ...s.plant.sensors };
      for (const [tag, data] of Object.entries(snap.sensors ?? {})) {
        if (nextSensors[tag] && typeof data.pv === 'number') {
          nextSensors[tag] = {
            ...nextSensors[tag],
            pv: data.pv,
            lastGoodPv: data.pv,
            faulted: typeof data.faulted === 'boolean' ? data.faulted : nextSensors[tag].faulted,
          };
        }
      }
      const nextEq = { ...s.plant.equipment };
      for (const [tag, d] of Object.entries(snap.equipment ?? {})) {
        if (nextEq[tag]) {
          const cur = nextEq[tag];
          nextEq[tag] = {
            ...cur,
            mode: typeof d.mode === 'boolean' ? (d.mode ? 'AUTO' : 'MANUAL') : cur.mode,
            remote: typeof d.remote === 'boolean' ? d.remote : cur.remote,
            frequencyHz: typeof d.frequencyHz === 'number' ? d.frequencyHz : cur.frequencyHz,
            manualSP: typeof d.manualSP === 'number' ? d.manualSP : cur.manualSP,
            faulted: typeof d.faulted === 'boolean' ? d.faulted : cur.faulted,
            status: d.faulted
              ? 'FAULTED'
              : d.statusCode === 2
              ? 'RUNNING'
              : d.statusCode === 1
              ? 'STARTING'
              : cur.status,
          };
        }
      }
      const nextValves = { ...s.plant.valves };
      for (const [tag, d] of Object.entries(snap.valves ?? {})) {
        if (nextValves[tag]) {
          const cur = nextValves[tag];
          nextValves[tag] = {
            ...cur,
            mode: typeof d.mode === 'boolean' ? (d.mode ? 'AUTO' : 'MANUAL') : cur.mode,
            positionPct: typeof d.positionPct === 'number' ? d.positionPct : cur.positionPct,
            targetPct: typeof d.targetPct === 'number' ? d.targetPct : cur.targetPct,
            faulted: typeof d.faulted === 'boolean' ? d.faulted : cur.faulted,
          };
        }
      }
      const nextPids = { ...s.plant.pids };
      for (const [tag, d] of Object.entries(snap.pids ?? {})) {
        if (nextPids[tag]) {
          nextPids[tag] = {
            ...nextPids[tag],
            sp: typeof d.sp === 'number' ? d.sp : nextPids[tag].sp,
            cvPct: typeof d.cvPct === 'number' ? d.cvPct : nextPids[tag].cvPct,
          };
        }
      }
      return {
        plant: {
          ...s.plant,
          sensors: nextSensors,
          equipment: nextEq,
          valves: nextValves,
          pids: nextPids,
        },
      };
    }),

  tick: (dtSec) =>
    set((s) => ({
      plant: stepPlantPhysics(s.plant, dtSec),
    })),

  resetPlant: () =>
    set({
      plant: createInitialPlantState(),
      openFaceplates: [],
    }),

  updateSandbox: (patch) =>
    set((s) => ({
      plant: { ...s.plant, sandbox: { ...s.plant.sandbox, ...patch } },
    })),

  openFaceplate: (type, targetTag, title) =>
    set((s) => {
      const existing = s.openFaceplates.find((w) => w.type === type && w.targetTag === targetTag);
      const nextZ = s.nextZ + 1;
      if (existing) {
        return {
          nextZ,
          openFaceplates: s.openFaceplates.map((w) => (w.id === existing.id ? { ...w, zIndex: nextZ } : w)),
        };
      }
      const offset = (s.openFaceplates.length % 5) * 26;
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const x = Math.max(12, Math.min(vw - 376, Math.round(vw * 0.52) + offset));
      const y = 76 + offset;
      const win: OpenFaceplate = {
        id: `${type}:${targetTag}`,
        type,
        targetTag,
        title,
        x,
        y,
        zIndex: nextZ,
      };
      return {
        nextZ,
        openFaceplates: [...s.openFaceplates, win],
      };
    }),

  closeFaceplate: (id) =>
    set((s) => ({ openFaceplates: s.openFaceplates.filter((w) => w.id !== id) })),

  focusFaceplate: (id) =>
    set((s) => {
      const nextZ = s.nextZ + 1;
      return {
        nextZ,
        openFaceplates: s.openFaceplates.map((w) => (w.id === id ? { ...w, zIndex: nextZ } : w)),
      };
    }),

  moveFaceplate: (id, x, y) =>
    set((s) => ({
      openFaceplates: s.openFaceplates.map((w) => (w.id === id ? { ...w, x, y } : w)),
    })),

  locateAndNavigate: (target) => {
    set({
      activeScreen: target.screen,
      locatedTarget: { ...target, ts: Date.now() },
    });
  },

  setEquipmentMode: (tag, mode) => {
    void sendPlcCommand({
      nodeId: `ns=3;s="${tag}"."Mode"`,
      value: mode === 'AUTO',
      dataType: 'Boolean',
      tag,
      field: 'Mode',
    });
    set((s) => {
      const eq = s.plant.equipment[tag];
      if (!eq || !eq.remote) return s;
      const nextPlant = appendAudit(
        {
          ...s.plant,
          equipment: { ...s.plant.equipment, [tag]: { ...eq, mode } },
        },
        tag,
        `Mode → ${mode}`
      );
      return { plant: nextPlant };
    });
  },

  setEquipmentRemote: (tag, remote) => {
    void sendHilInput(`${tag}_REM`, remote);
    set((s) => {
      const eq = s.plant.equipment[tag];
      if (!eq) return s;
      const nextPlant = appendAudit(
        {
          ...s.plant,
          equipment: {
            ...s.plant.equipment,
            [tag]: { ...eq, remote, mode: remote ? eq.mode : 'MANUAL' },
          },
        },
        tag,
        remote ? 'Selector → REMOTE (PLC REM = 1)' : 'Selector → LOCAL (PLC REM = 0)'
      );
      return { plant: nextPlant };
    });
  },

  commandEquipment: (tag, cmd) => {
    void sendPlcCommand({
      nodeId: `ns=3;s="${tag}"."${cmd === 'START' ? 'M_Start' : 'M_Stop'}"`,
      value: true,
      dataType: 'Boolean',
      tag,
      field: cmd,
    });
    set((s) => {
      const eq = s.plant.equipment[tag];
      if (!eq || !eq.remote || eq.mode !== 'MANUAL') return s;
      const nextPlant = appendAudit(
        {
          ...s.plant,
          equipment: {
            ...s.plant.equipment,
            [tag]: { ...eq, cmdStart: cmd === 'START' },
          },
        },
        tag,
        `Manual Command → ${cmd}`
      );
      return { plant: nextPlant };
    });
  },

  setEquipmentManualSP: (tag, spHz) => {
    const clamped = Number(clamp(spHz, VFD_MIN_HZ, VFD_MAX_HZ).toFixed(1));
    void sendPlcCommand({
      nodeId: `ns=3;s="${tag}"."M_SP"`,
      value: clamped,
      dataType: 'Float',
      tag,
      field: 'M_SP',
    });
    set((s) => {
      const eq = s.plant.equipment[tag];
      if (!eq) return s;
      return {
        plant: {
          ...s.plant,
          equipment: { ...s.plant.equipment, [tag]: { ...eq, manualSP: clamped } },
        },
      };
    });
  },

  setEquipmentFault: (tag, faulted) =>
    set((s) => {
      const eq = s.plant.equipment[tag];
      if (!eq) return s;
      const nextPlant = appendAudit(
        {
          ...s.plant,
          equipment: {
            ...s.plant.equipment,
            [tag]: {
              ...eq,
              faulted,
              status: faulted ? 'FAULTED' : 'STOPPED',
              frequencyHz: faulted ? 0 : eq.frequencyHz,
            },
          },
        },
        tag,
        faulted ? 'Injected VFD Hardware Fault' : 'Cleared VFD Fault'
      );
      return { plant: nextPlant };
    }),

  clearEquipmentFault: (tag) => get().setEquipmentFault(tag, false),

  commandValve: (tag, patch) => {
    const cur = get().plant.valves[tag];
    if (cur) {
      if (patch.mode !== undefined && !cur.manualOnly) {
        void sendPlcCommand({
          nodeId: `ns=3;s="${tag}"."Mode"`,
          value: patch.mode === 'AUTO',
          dataType: 'Boolean',
          tag,
          field: 'Mode',
        });
      }
      if (patch.cmdOpen !== undefined) {
        void sendPlcCommand({
          nodeId: `ns=3;s="${tag}"."${patch.cmdOpen ? 'M_Open' : 'M_Close'}"`,
          value: true,
          dataType: 'Boolean',
          tag,
          field: patch.cmdOpen ? 'M_Open' : 'M_Close',
        });
      }
      if (patch.targetPct !== undefined && cur.kind === 'CVAL') {
        void sendPlcCommand({
          nodeId: `ns=3;s="${tag}"."M_SP"`,
          value: Number(clamp(patch.targetPct, 0, 100).toFixed(1)),
          dataType: 'Float',
          tag,
          field: 'M_SP',
        });
      }
    }
    set((s) => {
      const v = s.plant.valves[tag];
      if (!v) return s;
      const nextMode = v.manualOnly ? 'MANUAL' : patch.mode ?? v.mode;
      const nextCmdOpen = patch.cmdOpen ?? v.cmdOpen;
      const nextTarget =
        patch.targetPct !== undefined
          ? clamp(patch.targetPct, 0, 100)
          : patch.cmdOpen !== undefined
          ? patch.cmdOpen
            ? 100
            : 0
          : v.targetPct;
      const nextFaulted = patch.faulted ?? v.faulted;
      const nextPlant = appendAudit(
        {
          ...s.plant,
          valves: {
            ...s.plant.valves,
            [tag]: {
              ...v,
              mode: nextMode,
              cmdOpen: nextCmdOpen,
              targetPct: nextTarget,
              faulted: nextFaulted,
            },
          },
        },
        tag,
        patch.faulted !== undefined
          ? patch.faulted
            ? 'Injected Valve Fault'
            : 'Cleared Valve Fault'
          : patch.mode
          ? `Mode → ${nextMode}`
          : patch.cmdOpen !== undefined
          ? `Manual → ${patch.cmdOpen ? 'OPEN' : 'CLOSE'}`
          : `Target → ${nextTarget.toFixed(0)}%`
      );
      return { plant: nextPlant };
    });
  },

  updatePid: (pidTag, patch) => {
    const curPid = get().plant.pids[pidTag];
    if (curPid && patch.sp !== undefined) {
      const nextSp = clamp(patch.sp, curPid.minSP, curPid.maxSP);
      void sendPlcCommand({
        nodeId: `ns=3;s="${pidTag}"."Setpoint"`,
        value: Number(nextSp.toFixed(2)),
        dataType: 'Float',
        tag: pidTag,
        field: 'Setpoint',
      });
    }
    set((s) => {
      const p = s.plant.pids[pidTag];
      if (!p) return s;
      const minFloor = p.isValvePid ? 0 : 30;
      const nextMin = patch.autoOutMinPct !== undefined ? clamp(patch.autoOutMinPct, minFloor, 100) : p.autoOutMinPct;
      const nextMax = patch.autoOutMaxPct !== undefined ? clamp(patch.autoOutMaxPct, nextMin, 100) : p.autoOutMaxPct;
      const updated: PIDLoop = {
        ...p,
        sp: patch.sp !== undefined ? clamp(patch.sp, p.minSP, p.maxSP) : p.sp,
        kp: patch.kp !== undefined ? Math.max(0, patch.kp) : p.kp,
        ki: patch.ki !== undefined ? Math.max(0, patch.ki) : p.ki,
        kd: patch.kd !== undefined ? Math.max(0, patch.kd) : p.kd,
        autoOutMinPct: nextMin,
        autoOutMaxPct: nextMax,
        integral: patch.reset ? (nextMin + nextMax) / 2 : p.integral,
        lastError: patch.reset ? 0 : p.lastError,
      };
      const nextPlant = appendAudit(
        { ...s.plant, pids: { ...s.plant.pids, [pidTag]: updated } },
        pidTag,
        patch.reset ? 'Reset PID Integrator' : `Updated PID SP=${updated.sp} (${updated.unit})`
      );
      return { plant: nextPlant };
    });
  },

  updateSensorAlarmLimits: (tag, patch) =>
    set((s) => {
      const sen = s.plant.sensors[tag];
      if (!sen) return s;
      return {
        plant: {
          ...s.plant,
          sensors: {
            ...s.plant.sensors,
            [tag]: { ...sen, alarms: { ...sen.alarms, ...patch } },
          },
        },
      };
    }),

  setSensorOverride: (tag, manualOverride, overrideValue) =>
    set((s) => {
      const sen = s.plant.sensors[tag];
      if (!sen) return s;
      const val = overrideValue !== undefined ? clamp(overrideValue, sen.minRange, sen.maxRange) : sen.overrideValue;
      return {
        plant: {
          ...s.plant,
          sensors: {
            ...s.plant.sensors,
            [tag]: { ...sen, manualOverride, overrideValue: val },
          },
        },
      };
    }),

  setSensorFault: (tag, faulted) =>
    set((s) => {
      const sen = s.plant.sensors[tag];
      if (!sen) return s;
      const nextPlant = appendAudit(
        {
          ...s.plant,
          sensors: { ...s.plant.sensors, [tag]: { ...sen, faulted } },
        },
        tag,
        faulted ? 'Injected Sensor Fault' : 'Cleared Sensor Fault'
      );
      return { plant: nextPlant };
    }),

  acknowledgeAlarm: (id) =>
    set((s) => ({
      plant: {
        ...s.plant,
        alarms: s.plant.alarms.map((a) =>
          a.id === id
            ? {
                ...a,
                acknowledged: true,
                ackTime: nowTimeStr(),
                state: a.active ? 'CAME_IN_ACK' : 'WENT_OUT_ACK',
              }
            : a
        ),
      },
    })),

  acknowledgeAllAlarms: () =>
    set((s) => {
      const t = nowTimeStr();
      return {
        plant: {
          ...s.plant,
          alarms: s.plant.alarms.map((a) =>
            a.acknowledged
              ? a
              : {
                  ...a,
                  acknowledged: true,
                  ackTime: t,
                  state: a.active ? 'CAME_IN_ACK' : 'WENT_OUT_ACK',
                }
          ),
        },
      };
    }),

  clearAllFaults: () =>
    set((s) => {
      const equipment = Object.fromEntries(
        Object.entries(s.plant.equipment).map(([k, u]) => [
          k,
          u.faulted ? { ...u, faulted: false, status: 'STOPPED' as const } : u,
        ])
      );
      const valves = Object.fromEntries(
        Object.entries(s.plant.valves).map(([k, v]) => [k, v.faulted ? { ...v, faulted: false } : v])
      );
      const sensors = Object.fromEntries(
        Object.entries(s.plant.sensors).map(([k, sen]) => [
          k,
          sen.faulted ? { ...sen, faulted: false } : sen,
        ])
      );
      return {
        plant: appendAudit({ ...s.plant, equipment, valves, sensors }, 'SYSTEM', 'Cleared All Simulated Faults'),
      };
    }),
}));
