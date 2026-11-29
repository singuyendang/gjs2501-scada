import React, { useState } from 'react';
import { Cpu, Layers, Network } from 'lucide-react';
import { GJS_IO_CHANNELS } from '../simulation/initialState.ts';
import { useGjsStore } from '../store/gjsStore.ts';

export const IoDiagScreen: React.FC = () => {
  const plant = useGjsStore((s) => s.plant);
  const plcStatus = useGjsStore((s) => s.plcStatus);
  const [filter, setFilter] = useState<'ALL' | 'DI' | 'DO' | 'AI' | 'AO'>('ALL');

  const rows = filter === 'ALL' ? GJS_IO_CHANNELS : GJS_IO_CHANNELS.filter((c) => c.type === filter);

  const liveValue = (tag: string): string => {
    const p601 = plant.equipment['B1F_P601'];
    const fa = plant.equipment['B1F_FA11002A'];
    if (tag === 'B1F_P601_RUN') return p601.status === 'RUNNING' ? 'TRUE (1)' : 'FALSE (0)';
    if (tag === 'B1F_P601_FLT') return p601.faulted ? 'TRUE (FAULT)' : 'FALSE (0)';
    if (tag === 'B1F_P601_REM') return p601.remote ? 'TRUE (REMOTE)' : 'FALSE (LOCAL)';
    if (tag === 'B1F_P601_STT_STP') return p601.status === 'RUNNING' || p601.status === 'STARTING' ? 'TRUE (1)' : 'FALSE (0)';
    if (tag === 'B1F_P601_Freq_FB' || tag === 'B1F_P601_Freq_SP') return `${p601.frequencyHz.toFixed(1)} Hz (${Math.round((p601.frequencyHz / 50) * 27648)})`;

    if (tag === 'B1F_FA11002A_RUN') return fa.status === 'RUNNING' ? 'TRUE (1)' : 'FALSE (0)';
    if (tag === 'B1F_FA11002A_FLT') return fa.faulted ? 'TRUE (FAULT)' : 'FALSE (0)';
    if (tag === 'B1F_FA11002A_REM') return fa.remote ? 'TRUE (REMOTE)' : 'FALSE (LOCAL)';
    if (tag === 'B1F_FA11002A_STT_STP') return fa.status === 'RUNNING' || fa.status === 'STARTING' ? 'TRUE (1)' : 'FALSE (0)';
    if (tag === 'B1F_FA11002A_Freq_FB' || tag === 'B1F_FA11002A_Freq_SP') return `${fa.frequencyHz.toFixed(1)} Hz (${Math.round((fa.frequencyHz / 50) * 27648)})`;

    if (tag.startsWith('B1F_TCV10602')) {
      const pct = plant.valves['B1F_TCV10602'].positionPct;
      return `${pct.toFixed(1)}% (${Math.round((pct / 100) * 27648)})`;
    }
    const xvMatch = tag.match(/^(B1F_XV1060[1-4])_(OPN|CLS|OCMD|CCMD)$/);
    if (xvMatch) {
      const v = plant.valves[xvMatch[1]];
      if (xvMatch[2] === 'OPN') return v.openFB ? 'TRUE (1)' : 'FALSE (0)';
      if (xvMatch[2] === 'CLS') return v.closeFB ? 'TRUE (1)' : 'FALSE (0)';
      if (xvMatch[2] === 'OCMD') return v.cmdOpen ? 'TRUE (1)' : 'FALSE (0)';
      return !v.cmdOpen ? 'TRUE (1)' : 'FALSE (0)';
    }
    const sTag = tag.replace(/_PV$/, '');
    const sen = plant.sensors[sTag];
    if (sen) return sen.faulted ? 'FAULT' : `${sen.pv.toFixed(sen.decimals)} ${sen.unit}`;
    return '--';
  };

  return (
    <div className="p-2.5 md:p-3 space-y-3 pb-20 md:pb-4 font-mono text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-sm font-bold text-white flex items-center gap-2">
          <Cpu className="w-4 h-4 text-cyan-400" />
          SIMATIC S7-1217C Hardware Rack, COHR2401 PLC Blocks &amp; 36 Active I/O Diagnostics
        </h1>
        <span className="px-2 py-1 rounded bg-[#0f1a2d] border border-[#223552] text-cyan-300 text-[11px] flex items-center gap-1.5">
          <Network className="w-3.5 h-3.5" /> {plcStatus.endpoint} (Standard SIMATIC OPC UA)
        </span>
      </div>

      {/* 4-Slot BOQ Hardware Rack */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {[
          { slot: 'Slot 1', name: 'CPU 1217C DC/DC/DC', mlfb: '6ES7 217-1AG40-0XB0 · FW V4.6', io: 'DI %I0..1 | DO %Q0..1 | AI %IW64..66 | AQ %QW64..66' },
          { slot: 'Slot 2', name: 'SM 1223 DI8/DQ8', mlfb: '6ES7 223-1BH32-0XB0', io: 'DI %I8.0..8.7 | DO %Q8.0..8.7' },
          { slot: 'Slot 3', name: 'SM 1231 AI8 x 13-bit', mlfb: '6ES7 231-4HF32-0XB0', io: 'AI %IW112..%IW126 (7 active + 1 spare)' },
          { slot: 'Slot 4', name: 'SM 1232 AQ4 x 14-bit', mlfb: '6ES7 232-4HD32-0XB0', io: 'AQ %QW128..%QW134 (1 active + 3 spare)' },
        ].map((m) => (
          <div key={m.slot} className="bg-[#0f1a2d] border border-[#263f63] rounded p-2.5 space-y-1">
            <div className="text-[10px] text-cyan-400 font-bold">{m.slot}</div>
            <div className="font-bold text-white">{m.name}</div>
            <div className="text-[10px] text-slate-400">{m.mlfb}</div>
            <div className="text-[10px] text-emerald-300">{m.io}</div>
          </div>
        ))}
      </div>

      {/* COHR2401 TIA V18 Block Tree Summary */}
      <div className="bg-[#0f1a2d] border border-[#223552] rounded p-2.5 space-y-1.5">
        <div className="text-[10.5px] font-bold text-amber-300 flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5" /> TIA Portal V18 COHR2401 Standard Software Architecture (`GJS2501.ap18` · 0 SW Errors)
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-[10.5px] text-slate-300">
          <div><b className="text-cyan-300">1_OB Call (LAD/FBD):</b> Main [OB1], PID [OB30], SENSORS [OB31], MOTORS [OB32], XVAL [OB33], CVAL [OB124], Initilize [OB100], Miscellaneous [OB123]</div>
          <div><b className="text-emerald-300">2_Sequence (LAD) &amp; FB_Equipment:</b> FC_PCW, FC_EXH · FB_VFDv01, FB_CVALv01, FB_XVALv01, FB_ANALOGv01</div>
          <div><b className="text-fuchsia-300">DBs &amp; Technology Objects:</b> AnalogDB, ControlDB, MachineDB, SetPoint, Diagnostic · 13 Instance DBs · 3x PID_Compact V2.3</div>
        </div>
      </div>

      {/* Filter & 36 Active I/O Table */}
      <div className="flex items-center gap-1.5">
        {(['ALL', 'DI', 'DO', 'AI', 'AO'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setFilter(t)}
            className={`px-2.5 py-1 rounded border font-bold cursor-pointer ${
              filter === t ? 'bg-cyan-600 border-cyan-300 text-white' : 'bg-[#0f1a2d] border-[#223552] text-slate-300'
            }`}
          >
            {t} ({t === 'ALL' ? GJS_IO_CHANNELS.length : GJS_IO_CHANNELS.filter((c) => c.type === t).length})
          </button>
        ))}
      </div>

      <div className="bg-[#0f1a2d] border border-[#223552] rounded overflow-x-auto">
        <table className="w-full min-w-[720px] text-left border-collapse">
          <thead>
            <tr className="bg-[#162540] text-slate-300 border-b border-[#223552]">
              <th className="p-2">Slot</th>
              <th className="p-2">Type</th>
              <th className="p-2">Address</th>
              <th className="p-2">PLC Tag</th>
              <th className="p-2">Description</th>
              <th className="p-2">Live Value</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.address} className="border-b border-[#1c2d4a] text-slate-200 hover:bg-[#14223a]">
                <td className="p-2 text-slate-400">S{r.slot}</td>
                <td className="p-2 font-bold text-cyan-300">{r.type}</td>
                <td className="p-2 font-bold text-amber-300">{r.address}</td>
                <td className="p-2 font-bold text-white">{r.tag}</td>
                <td className="p-2 text-slate-300">{r.description}</td>
                <td className="p-2 font-bold text-emerald-300">{liveValue(r.tag)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
