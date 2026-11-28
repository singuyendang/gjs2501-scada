// Symbolic OPC UA NodeIds matching GJS2501 TIA Portal V18 S7-1217C Standard Server Interface
export const GJS_OPCUA_NODES = {
  vfds: {
    B1F_P601: {
      mode: 'ns=3;s="B1F_P601"."Mode_Auto"',
      cmdStart: 'ns=3;s="B1F_P601"."Man_Start"',
      runFb: 'ns=3;s="B1F_P601"."Out_Running"',
      faulted: 'ns=3;s="B1F_P601"."Out_Fault"',
      remote: 'ns=3;s="B1F_P601"."In_Remote"',
      manualSpHz: 'ns=3;s="B1F_P601"."Man_FreqSP"',
      activeSpHz: 'ns=3;s="B1F_P601"."Out_FreqSP"',
      freqFbHz: 'ns=3;s="B1F_P601"."Out_FreqFB"',
    },
    B1F_FA11002A: {
      mode: 'ns=3;s="B1F_FA11002A"."Mode_Auto"',
      cmdStart: 'ns=3;s="B1F_FA11002A"."Man_Start"',
      runFb: 'ns=3;s="B1F_FA11002A"."Out_Running"',
      faulted: 'ns=3;s="B1F_FA11002A"."Out_Fault"',
      remote: 'ns=3;s="B1F_FA11002A"."In_Remote"',
      manualSpHz: 'ns=3;s="B1F_FA11002A"."Man_FreqSP"',
      activeSpHz: 'ns=3;s="B1F_FA11002A"."Out_FreqSP"',
      freqFbHz: 'ns=3;s="B1F_FA11002A"."Out_FreqFB"',
    },
  },
  cvals: {
    B1F_TCV10602: {
      mode: 'ns=3;s="B1F_TCV10602"."Mode_Auto"',
      manualSpPct: 'ns=3;s="B1F_TCV10602"."Man_OpenPct"',
      activeSpPct: 'ns=3;s="B1F_TCV10602"."Out_CVPct"',
      pvPct: 'ns=3;s="B1F_TCV10602"."Out_PVPct"',
    },
  },
  sensors: {
    B1F_FIT10601: 'ns=3;s="B1F_FIT10601"."PV"',
    B1F_TT10601: 'ns=3;s="B1F_TT10601"."PV"',
    B1F_PIT10601: 'ns=3;s="B1F_PIT10601"."PV"',
    B1F_TT10602: 'ns=3;s="B1F_TT10602"."PV"',
    B1F_DPT10601: 'ns=3;s="B1F_DPT10601"."PV"',
    B1F_PIT11003: 'ns=3;s="B1F_PIT11003"."PV"',
  },
  pids: {
    B1F_P601_PID: 'ns=3;s="GJS_SetPointDB"."PCW_DPT_SP"',
    B1F_TCV10602_PID: 'ns=3;s="GJS_SetPointDB"."PCW_Temp_SP"',
    B1F_FA11002A_PID: 'ns=3;s="GJS_SetPointDB"."GEX_Press_SP"',
  },
};
