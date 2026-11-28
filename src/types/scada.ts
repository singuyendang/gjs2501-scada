export type OperatingMode = 'AUTO' | 'MANUAL';
export type DataSourceMode = 'SIM' | 'PLC_LIVE';
export type ScreenId = 'overview' | 'pcw' | 'gex' | 'plant3d' | 'trends' | 'alarms' | 'iodiag';

export type AlarmState = 'CAME_IN' | 'WENT_OUT' | 'CAME_IN_ACK' | 'WENT_OUT_ACK';
export type AlarmSeverity = 'FAULT' | 'HHA' | 'HA' | 'LA' | 'LLA';

export interface VfdEquipment {
  tag: string;
  label: string;
  system: 'PCW' | 'GEX';
  location: string;
  ratedSpec: string;
  remote: boolean;         // DI *_REM (TRUE = Remote, FALSE = Local lock)
  mode: OperatingMode;
  cmdStart: boolean;       // Single-coil DO *_STT_STP
  runFb: boolean;          // DI *_RUN
  hwFault: boolean;        // DI *_FLT
  faulted: boolean;
  interlock: boolean;
  autoSpHz: number;
  manualSpHz: number;
  activeSpHz: number;      // AO *_Freq_SP
  freqFbHz: number;        // AI *_Freq_FB
  minHz: number;
  maxHz: number;
  runHours: number;
  powerKw: number;
  io: {
    rem: string;
    flt: string;
    run: string;
    sttStp: string;
    freqSp: string;
    freqFb: string;
  };
}

export interface ModulatingValve {
  tag: string;
  label: string;
  system: 'PCW';
  mode: OperatingMode;
  autoSpPct: number;
  manualSpPct: number;
  activeSpPct: number;     // AO *_CV
  pvPct: number;           // AI *_PV
  faulted: boolean;
  io: {
    cv: string;
    pv: string;
  };
}

export interface OnOffValve {
  tag: string;
  label: string;
  role: string;
  system: 'PCW';
  mode: OperatingMode;
  manualOnly: boolean;
  cmdOpen: boolean;        // DO *_OCMD
  cmdClose: boolean;       // DO *_CCMD
  openFb: boolean;         // DI *_OPN
  closeFb: boolean;        // DI *_CLS
  faulted: boolean;
  io: {
    ocmd: string;
    ccmd: string;
    opn: string;
    cls: string;
  };
}

export interface AnalogSensor {
  tag: string;
  label: string;
  system: 'PCW' | 'GEX';
  unit: string;
  pv: number;
  rawValue: number;
  minRange: number;
  maxRange: number;
  hhSp: number;
  hSp: number;
  lSp: number;
  llSp: number;
  io: string;
  slot: string;
}

export interface PidLoop {
  tag: string;
  label: string;
  system: 'PCW' | 'GEX';
  pvTag: string;
  outTag: string;
  unit: string;
  enabled: boolean;
  reverseActing: boolean;
  setpoint: number;
  spMin: number;
  spMax: number;
  kp: number;
  ti: number;
  integral: number;
  output: number;
  outMin: number;
  outMax: number;
  outUnit: string;
}

export interface AlarmEvent {
  id: string;
  number: number;
  system: 'PCW' | 'GEX';
  tag: string;
  severity: AlarmSeverity;
  state: AlarmState;
  message: string;
  cameInAt: number;
  wentOutAt?: number;
  ackAt?: number;
  ackBy?: string;
}

export interface TrendPoint {
  ts: number;
  B1F_FIT10601: number;
  B1F_TT10601: number;
  B1F_TT10602: number;
  B1F_PIT10601: number;
  B1F_DPT10601: number;
  B1F_P601_Hz: number;
  B1F_TCV10602_PV: number;
  B1F_PIT11003: number;
  B1F_FA11002A_Hz: number;
}

export interface AuditEntry {
  id: string;
  ts: number;
  user: string;
  role: string;
  tag: string;
  action: string;
  value: string;
  source: DataSourceMode;
}

export interface PlcHealth {
  connected: boolean;
  endpoint: string;
  latencyMs: number;
  cpuModel: string;
  lastError: string | null;
}
