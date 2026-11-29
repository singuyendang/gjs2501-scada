export type GjsSubsystemId = 'pcw' | 'exh';

export type GjsScreenId =
  | 'gjs_overview_1f'
  | 'gjs_pcw'
  | 'gjs_exh'
  | 'gjs_3d_twin'
  | 'gjs_trend_online'
  | 'gjs_trend_history'
  | 'gjs_alarms_online'
  | 'gjs_alarms_history'
  | 'gjs_io_diag';

export type EquipmentKind = 'vfd' | 'dol';
export type ControlMode = 'AUTO' | 'MANUAL';
export type EquipmentStatus = 'STOPPED' | 'STARTING' | 'RUNNING' | 'STOPPING' | 'FAULTED';
export type SensorAlarmLevel = 'NORMAL' | 'HHA' | 'HA' | 'LA' | 'LLA' | 'FAULT';

export interface EquipmentUnit {
  tag: string;
  label: string;
  subsystem: GjsSubsystemId;
  kind: EquipmentKind;
  mode: ControlMode;
  remote: boolean; // PLC FB Inputs.Local (*_REM): true = REMOTE (SCADA allowed), false = LOCAL (Field panel only)
  status: EquipmentStatus;
  cmdStart: boolean;
  startTimerSec: number;
  frequencyHz: number; // 0 when stopped/faulted, strictly 15.0..50.0 when VFD running
  manualSP: number; // 15..50 Hz for VFD
  loadPct: number;
  runHours: number;
  ratedKw: number;
  interlockOk: boolean;
  interlockReason: string;
  sttPerm: boolean;
  stpPerm: boolean;
  faulted: boolean;
}

export interface ValveUnit {
  tag: string;
  label: string;
  subsystem: GjsSubsystemId;
  kind: 'CVAL' | 'XVAL';
  manualOnly: boolean;
  mode: ControlMode;
  cmdOpen: boolean;
  targetPct: number; // 0..100
  positionPct: number; // 0..100
  openFB: boolean;
  closeFB: boolean;
  permissive: boolean;
  faulted: boolean;
  pidTag?: string;
}

export interface SensorAlarmConfig {
  hhaSP: number;
  haSP: number;
  laSP: number;
  llaSP: number;
  hhaEn: boolean;
  haEn: boolean;
  laEn: boolean;
  llaEn: boolean;
  activeLevel: SensorAlarmLevel;
}

export interface AnalogSensor {
  tag: string;
  label: string;
  subsystem: GjsSubsystemId;
  kind: 'TIT' | 'PIT_BAR' | 'PIT_PA' | 'DPT' | 'FIT';
  pv: number;
  lastGoodPv: number;
  unit: string;
  minRange: number;
  maxRange: number;
  decimals: number;
  manualOverride: boolean;
  overrideValue: number;
  faulted: boolean;
  alarms: SensorAlarmConfig;
}

export interface PIDLoop {
  tag: string;
  label: string;
  subsystem: GjsSubsystemId;
  sensorTag: string;
  sp: number;
  kp: number;
  ki: number;
  kd: number;
  reverseActing: boolean; // true: PV < SP => increase CV; false: PV > SP => increase CV
  integral: number;
  lastError: number;
  lastPv?: number;
  dFiltered?: number;
  cvPct: number; // 0..100%
  isValvePid: boolean;
  autoOutMinPct: number;
  autoOutMaxPct: number;
  unit: string;
  minSP: number;
  maxSP: number;
}

export type WinccAlarmState = 'CAME_IN' | 'CAME_IN_ACK' | 'WENT_OUT' | 'WENT_OUT_ACK';

export interface AlarmRecord {
  id: string;
  number: number;
  timestamp: string;
  cameInDate: string;
  cameInTime: string;
  wentOutTime: string | null;
  ackTime: string | null;
  simTimeSec: number;
  tag: string;
  subsystem: GjsSubsystemId;
  alarmClass: 'ALARM' | 'WARNING';
  severity: 'HHA' | 'HA' | 'LA' | 'LLA' | 'FAULT';
  message: string;
  state: WinccAlarmState;
  active: boolean;
  acknowledged: boolean;
}

export interface AuditEntry {
  id: string;
  time: string;
  user: string;
  tag: string;
  action: string;
}

export interface TrendPoint {
  simTimeSec: number;
  wallMs?: number;
  timeLabel: string;
  values: Record<string, number>;
}

export interface SandboxControls {
  paused: boolean;
  timeScale: 1 | 5 | 10;
  noiseAmplitudePct: number; // 0..300
  pcwToolLoadPct: number; // 20..100, default 55
  chwSupplyTempC: number; // 6..15, default 9.5
  carbonFilterClogPct: number; // 0..100, default 18
}

export type FaceplateType =
  | 'Fpl_VFD'
  | 'Fpl_DOL'
  | 'Fpl_CVAL'
  | 'Fpl_XVAL'
  | 'Fpl_PID'
  | 'Fpl_Sensor';

export interface OpenFaceplate {
  id: string;
  type: FaceplateType;
  targetTag: string;
  title: string;
  x: number;
  y: number;
  zIndex: number;
}

export type DataSourceMode = 'SIMULATION' | 'PLC_LIVE';

export interface PlcHealthStatus {
  gatewayOnline: boolean;
  plcConnected: boolean;
  endpoint: string;
  latencyMs: number;
  cpuModel: string;
  lastError: string | null;
}

export interface IoChannelSpec {
  slot: number;
  module: string;
  channel: string;
  address: string;
  type: 'DI' | 'DO' | 'AI' | 'AO';
  tag: string;
  description: string;
}

export interface PlantState {
  simTimeSec: number;
  nextAlarmNumber: number;
  equipment: Record<string, EquipmentUnit>;
  valves: Record<string, ValveUnit>;
  sensors: Record<string, AnalogSensor>;
  pids: Record<string, PIDLoop>;
  alarms: AlarmRecord[];
  auditLog: AuditEntry[];
  trends: TrendPoint[];
  sandbox: SandboxControls;
}
