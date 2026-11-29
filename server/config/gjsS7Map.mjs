// ============================================================================
// GJS2501 — Exact TIA Portal V18 S7-1217C Non-Optimized DB Byte Offset Map
// Verified directly from TIA Openness XML exports (GJS2501.ap18, CPU 1217C FW V4.6)
// Used by nodes7 over S7-PLCSIM V18 + NetToPLCSim (ISO-on-TCP RFC1006, Port 102, Rack 0, Slot 1)
// ============================================================================

export const GJS_S7_READ_MAP = {
  // ---- Analog Sensors (FB_ANALOGv01: DB108..DB113) ----
  // PV = REAL32 | HHA = X36.0 | HA = X36.1 | LA = X36.2 | LLA = X36.3 | Faulted = X36.4
  'sensors.B1F_FIT10601.pv': 'DB108,REAL32',
  'sensors.B1F_FIT10601.faulted': 'DB108,X36.4',
  'sensors.B1F_TT10601.pv': 'DB109,REAL32',
  'sensors.B1F_TT10601.faulted': 'DB109,X36.4',
  'sensors.B1F_PIT10601.pv': 'DB110,REAL32',
  'sensors.B1F_PIT10601.faulted': 'DB110,X36.4',
  'sensors.B1F_TT10602.pv': 'DB111,REAL32',
  'sensors.B1F_TT10602.faulted': 'DB111,X36.4',
  'sensors.B1F_DPT10601.pv': 'DB112,REAL32',
  'sensors.B1F_DPT10601.faulted': 'DB112,X36.4',
  'sensors.B1F_PIT11003.pv': 'DB113,REAL32',
  'sensors.B1F_PIT11003.faulted': 'DB113,X36.4',

  // ---- VFDs (FB_VFDv01: DB101 = B1F_P601, DB102 = B1F_FA11002A) ----
  // Local=X0.1, Mode=X0.2, M_Start=X0.5, M_Stop=X0.6, M_SP=REAL6, Status=INT24, PV=REAL28, SP=REAL32, Faulted=X36.0
  'equipment.B1F_P601.remote': 'DB101,X0.1',
  'equipment.B1F_P601.mode': 'DB101,X0.2',
  'equipment.B1F_P601.manualSP': 'DB101,REAL6',
  'equipment.B1F_P601.statusCode': 'DB101,INT24',
  'equipment.B1F_P601.frequencyHz': 'DB101,REAL28',
  'equipment.B1F_P601.faulted': 'DB101,X36.0',

  'equipment.B1F_FA11002A.remote': 'DB102,X0.1',
  'equipment.B1F_FA11002A.mode': 'DB102,X0.2',
  'equipment.B1F_FA11002A.manualSP': 'DB102,REAL6',
  'equipment.B1F_FA11002A.statusCode': 'DB102,INT24',
  'equipment.B1F_FA11002A.frequencyHz': 'DB102,REAL28',
  'equipment.B1F_FA11002A.faulted': 'DB102,X36.0',

  // ---- Control Valve (FB_CVALv01: DB103 = B1F_TCV10602) ----
  // Mode=X0.1, M_SP=REAL6, Status=INT18, Faulted=X20.0, PV=REAL24, SP=REAL28
  'valves.B1F_TCV10602.mode': 'DB103,X0.1',
  'valves.B1F_TCV10602.positionPct': 'DB103,REAL24',
  'valves.B1F_TCV10602.targetPct': 'DB103,REAL28',
  'valves.B1F_TCV10602.faulted': 'DB103,X20.0',

  // ---- On/Off Valves (FB_XVALv01: DB104..DB107) ----
  // Mode=X0.1, M_Open=X0.4, M_Close=X0.5, CloseFB=X0.6, OpenFB=X0.7, Faulted=X6.2, Status=INT8
  'valves.B1F_XV10601.mode': 'DB104,X0.1',
  'valves.B1F_XV10601.statusCode': 'DB104,INT8',
  'valves.B1F_XV10601.faulted': 'DB104,X6.2',

  'valves.B1F_XV10602.mode': 'DB105,X0.1',
  'valves.B1F_XV10602.statusCode': 'DB105,INT8',
  'valves.B1F_XV10602.faulted': 'DB105,X6.2',

  'valves.B1F_XV10603.mode': 'DB106,X0.1',
  'valves.B1F_XV10603.statusCode': 'DB106,INT8',
  'valves.B1F_XV10603.faulted': 'DB106,X6.2',

  'valves.B1F_XV10604.mode': 'DB107,X0.1',
  'valves.B1F_XV10604.statusCode': 'DB107,INT8',
  'valves.B1F_XV10604.faulted': 'DB107,X6.2',

  // ---- PID Setpoints (Global DB4 "SetPoint": PID[1..10] REAL at byte 0, 4, 8) ----
  'pids.B1F_P601_PID.sp': 'DB4,REAL0',
  'pids.B1F_TCV10602_PID.sp': 'DB4,REAL4',
  'pids.B1F_FA11002A_PID.sp': 'DB4,REAL8',
};

// Bi-directional command mapping from (tag, field) -> S7 address
export const GJS_S7_WRITE_MAP = {
  // VFDs
  'B1F_P601.Mode': 'DB101,X0.2',
  'B1F_P601.M_Start': 'DB101,X0.5',
  'B1F_P601.START': 'DB101,X0.5',
  'B1F_P601.M_Stop': 'DB101,X0.6',
  'B1F_P601.STOP': 'DB101,X0.6',
  'B1F_P601.M_SP': 'DB101,REAL6',
  'B1F_P601.Local': 'DB101,X0.1',

  'B1F_FA11002A.Mode': 'DB102,X0.2',
  'B1F_FA11002A.M_Start': 'DB102,X0.5',
  'B1F_FA11002A.START': 'DB102,X0.5',
  'B1F_FA11002A.M_Stop': 'DB102,X0.6',
  'B1F_FA11002A.STOP': 'DB102,X0.6',
  'B1F_FA11002A.M_SP': 'DB102,REAL6',
  'B1F_FA11002A.Local': 'DB102,X0.1',

  // Control Valve TCV-10602
  'B1F_TCV10602.Mode': 'DB103,X0.1',
  'B1F_TCV10602.M_SP': 'DB103,REAL6',

  // On/Off Valves XV-10601..10604
  'B1F_XV10601.Mode': 'DB104,X0.1',
  'B1F_XV10601.M_Open': 'DB104,X0.4',
  'B1F_XV10601.M_Close': 'DB104,X0.5',
  'B1F_XV10602.Mode': 'DB105,X0.1',
  'B1F_XV10602.M_Open': 'DB105,X0.4',
  'B1F_XV10602.M_Close': 'DB105,X0.5',
  'B1F_XV10603.Mode': 'DB106,X0.1',
  'B1F_XV10603.M_Open': 'DB106,X0.4',
  'B1F_XV10603.M_Close': 'DB106,X0.5',
  'B1F_XV10604.Mode': 'DB107,X0.1',
  'B1F_XV10604.M_Open': 'DB107,X0.4',
  'B1F_XV10604.M_Close': 'DB107,X0.5',

  // PID Setpoints (DB4 "SetPoint".PID[1..3])
  'B1F_P601_PID.Setpoint': 'DB4,REAL0',
  'B1F_TCV10602_PID.Setpoint': 'DB4,REAL4',
  'B1F_FA11002A_PID.Setpoint': 'DB4,REAL8',
};

// HIL %I physical DI mapping for S7-1217C (Slot 1 Onboard DI + Slot 2 SM 1223 DI8/DQ8)
export const GJS_S7_HIL_IO_MAP = {
  B1F_XV10601_OPN: 'I0.0',
  B1F_XV10601_CLS: 'I0.1',
  B1F_XV10602_OPN: 'I0.2',
  B1F_XV10602_CLS: 'I0.3',
  B1F_XV10603_OPN: 'I0.4',
  B1F_XV10603_CLS: 'I0.5',
  B1F_XV10604_OPN: 'I0.6',
  B1F_XV10604_CLS: 'I0.7',
  B1F_P601_FLT: 'I1.0',
  B1F_P601_RUN: 'I1.1',
  B1F_P601_REM: 'I8.0',
  B1F_FA11002A_FLT: 'I8.1',
  B1F_FA11002A_RUN: 'I8.2',
  B1F_FA11002A_REM: 'I8.3',
};

export function resolveS7WriteAddress(tag, field, nodeId) {
  const direct = GJS_S7_WRITE_MAP[`${tag}.${field}`];
  if (direct) return direct;
  if (typeof nodeId === 'string') {
    const m = nodeId.match(/"([^"]+)"\."([^"]+)"/);
    if (m) {
      const resolved = GJS_S7_WRITE_MAP[`${m[1]}.${m[2]}`];
      if (resolved) return resolved;
    }
  }
  return null;
}
