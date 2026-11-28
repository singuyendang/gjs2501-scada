import React, { useMemo, useState } from 'react';
import { Cpu, Search, Server } from 'lucide-react';
import { useGjsStore } from '../store/gjsStore';

interface IoRow {
  addr: string;
  slot: string;
  type: 'DI' | 'DO' | 'AI' | 'AO';
  tag: string;
  system: 'PCW' | 'GEX';
  desc: string;
  value: string;
}

const RACK_SLOTS = [
  {
    slot: 'R0_S1',
    name: 'CPU 1217C DC/DC/DC',
    part: '6ES7 217-1AG40-0XB0',
    io: '14 DI · 10 DO · 2 AI · 2 AO',
    accent: 'border-cyan-500/50 bg-cyan-950/30',
  },
  {
    slot: 'R0_S2',
    name: 'SM 1223 DI8/DQ8',
    part: '6ES7 223-1BH32-0XB0',
    io: '%I8.0..7 · %Q8.0..7',
    accent: 'border-emerald-500/40 bg-emerald-950/20',
  },
  {
    slot: 'R0_S3',
    name: 'SM 1231 AI8 x 13-bit',
    part: '6ES7 231-4HF32-0XB0',
    io: '%IW112..%IW126',
    accent: 'border-amber-500/40 bg-amber-950/20',
  },
  {
    slot: 'R0_S4',
    name: 'SM 1232 AQ4 x 14-bit',
    part: '6ES7 232-4HD32-0XB0',
    io: '%QW128..%QW134',
    accent: 'border-indigo-500/40 bg-indigo-950/20',
  },
];

export const IoDiagScreen: React.FC = () => {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'DI' | 'DO' | 'AI' | 'AO'>('ALL');
  const plant = useGjsStore((s) => s.plant);
  const plcHealth = useGjsStore((s) => s.plcHealth);
  const sourceMode = useGjsStore((s) => s.sourceMode);

  const rows = useMemo<IoRow[]>(() => {
    const p = plant.vfds.B1F_P601;
    const fa = plant.vfds.B1F_FA11002A;
    const tcv = plant.cvals.B1F_TCV10602;
    const xv1 = plant.xvals.B1F_XV10601;
    const xv2 = plant.xvals.B1F_XV10602;
    const xv3 = plant.xvals.B1F_XV10603;
    const xv4 = plant.xvals.B1F_XV10604;
    const s = plant.sensors;

    return [
      // 14 DI
      { addr: '%I0.0', slot: 'R0_S1', type: 'DI', tag: 'B1F_XV10601_OPN', system: 'PCW', desc: 'Bypass Valve Open FB', value: String(xv1.openFb) },
      { addr: '%I0.1', slot: 'R0_S1', type: 'DI', tag: 'B1F_XV10601_CLS', system: 'PCW', desc: 'Bypass Valve Close FB', value: String(xv1.closeFb) },
      { addr: '%I0.2', slot: 'R0_S1', type: 'DI', tag: 'B1F_XV10602_OPN', system: 'PCW', desc: 'Main Header Valve Open FB', value: String(xv2.openFb) },
      { addr: '%I0.3', slot: 'R0_S1', type: 'DI', tag: 'B1F_XV10602_CLS', system: 'PCW', desc: 'Main Header Valve Close FB', value: String(xv2.closeFb) },
      { addr: '%I0.4', slot: 'R0_S1', type: 'DI', tag: 'B1F_XV10603_OPN', system: 'PCW', desc: 'RO Make-up Valve Open FB', value: String(xv3.openFb) },
      { addr: '%I0.5', slot: 'R0_S1', type: 'DI', tag: 'B1F_XV10603_CLS', system: 'PCW', desc: 'RO Make-up Valve Close FB', value: String(xv3.closeFb) },
      { addr: '%I0.6', slot: 'R0_S1', type: 'DI', tag: 'B1F_XV10604_OPN', system: 'PCW', desc: 'Drain Valve Open FB', value: String(xv4.openFb) },
      { addr: '%I0.7', slot: 'R0_S1', type: 'DI', tag: 'B1F_XV10604_CLS', system: 'PCW', desc: 'Drain Valve Close FB', value: String(xv4.closeFb) },
      { addr: '%I1.0', slot: 'R0_S1', type: 'DI', tag: 'B1F_P601_FLT', system: 'PCW', desc: 'P-601 VFD Fault', value: String(p.hwFault) },
      { addr: '%I1.1', slot: 'R0_S1', type: 'DI', tag: 'B1F_P601_RUN', system: 'PCW', desc: 'P-601 VFD Running', value: String(p.runFb) },
      { addr: '%I8.0', slot: 'R0_S2', type: 'DI', tag: 'B1F_P601_REM', system: 'PCW', desc: 'P-601 Remote Selector', value: String(p.remote) },
      { addr: '%I8.1', slot: 'R0_S2', type: 'DI', tag: 'B1F_FA11002A_FLT', system: 'GEX', desc: 'FA-11002A VFD Fault', value: String(fa.hwFault) },
      { addr: '%I8.2', slot: 'R0_S2', type: 'DI', tag: 'B1F_FA11002A_RUN', system: 'GEX', desc: 'FA-11002A VFD Running', value: String(fa.runFb) },
      { addr: '%I8.3', slot: 'R0_S2', type: 'DI', tag: 'B1F_FA11002A_REM', system: 'GEX', desc: 'FA-11002A Remote Selector', value: String(fa.remote) },

      // 10 DO
      { addr: '%Q0.4', slot: 'R0_S1', type: 'DO', tag: 'B1F_XV10601_OCMD', system: 'PCW', desc: 'Bypass Valve Open CMD', value: String(xv1.cmdOpen) },
      { addr: '%Q0.5', slot: 'R0_S1', type: 'DO', tag: 'B1F_XV10601_CCMD', system: 'PCW', desc: 'Bypass Valve Close CMD', value: String(xv1.cmdClose) },
      { addr: '%Q0.6', slot: 'R0_S1', type: 'DO', tag: 'B1F_XV10602_OCMD', system: 'PCW', desc: 'Main Valve Open CMD', value: String(xv2.cmdOpen) },
      { addr: '%Q0.7', slot: 'R0_S1', type: 'DO', tag: 'B1F_XV10602_CCMD', system: 'PCW', desc: 'Main Valve Close CMD', value: String(xv2.cmdClose) },
      { addr: '%Q1.0', slot: 'R0_S1', type: 'DO', tag: 'B1F_XV10603_OCMD', system: 'PCW', desc: 'RO Make-up Open CMD', value: String(xv3.cmdOpen) },
      { addr: '%Q1.1', slot: 'R0_S1', type: 'DO', tag: 'B1F_XV10603_CCMD', system: 'PCW', desc: 'RO Make-up Close CMD', value: String(xv3.cmdClose) },
      { addr: '%Q8.0', slot: 'R0_S2', type: 'DO', tag: 'B1F_XV10604_OCMD', system: 'PCW', desc: 'Drain Valve Open CMD', value: String(xv4.cmdOpen) },
      { addr: '%Q8.1', slot: 'R0_S2', type: 'DO', tag: 'B1F_XV10604_CCMD', system: 'PCW', desc: 'Drain Valve Close CMD', value: String(xv4.cmdClose) },
      { addr: '%Q8.2', slot: 'R0_S2', type: 'DO', tag: 'B1F_P601_STT_STP', system: 'PCW', desc: 'P-601 Single-Coil Start/Stop', value: String(p.cmdStart) },
      { addr: '%Q8.3', slot: 'R0_S2', type: 'DO', tag: 'B1F_FA11002A_STT_STP', system: 'GEX', desc: 'FA-11002A Single-Coil Start/Stop', value: String(fa.cmdStart) },

      // 9 AI
      { addr: '%IW64', slot: 'R0_S1', type: 'AI', tag: 'B1F_P601_Freq_FB', system: 'PCW', desc: 'P-601 Frequency Feedback', value: `${p.freqFbHz.toFixed(1)} Hz` },
      { addr: '%IW66', slot: 'R0_S1', type: 'AI', tag: 'B1F_FA11002A_Freq_FB', system: 'GEX', desc: 'FA-11002A Frequency Feedback', value: `${fa.freqFbHz.toFixed(1)} Hz` },
      { addr: '%IW112', slot: 'R0_S3', type: 'AI', tag: 'B1F_FIT10601_PV', system: 'PCW', desc: 'PCW Supply Flowrate', value: `${s.B1F_FIT10601.pv.toFixed(1)} m³/h` },
      { addr: '%IW114', slot: 'R0_S3', type: 'AI', tag: 'B1F_TT10601_PV', system: 'PCW', desc: 'PCW Supply Temperature', value: `${s.B1F_TT10601.pv.toFixed(1)} °C` },
      { addr: '%IW116', slot: 'R0_S3', type: 'AI', tag: 'B1F_PIT10601_PV', system: 'PCW', desc: 'PCW Supply Pressure', value: `${s.B1F_PIT10601.pv.toFixed(2)} barg` },
      { addr: '%IW118', slot: 'R0_S3', type: 'AI', tag: 'B1F_TCV10602_PV', system: 'PCW', desc: 'CHW Modulating Valve Pos FB', value: `${tcv.pvPct.toFixed(1)} %` },
      { addr: '%IW120', slot: 'R0_S3', type: 'AI', tag: 'B1F_TT10602_PV', system: 'PCW', desc: 'PCW Return Temperature', value: `${s.B1F_TT10602.pv.toFixed(1)} °C` },
      { addr: '%IW122', slot: 'R0_S3', type: 'AI', tag: 'B1F_DPT10601_PV', system: 'PCW', desc: 'PCW Differential Pressure', value: `${s.B1F_DPT10601.pv.toFixed(2)} bar` },
      { addr: '%IW124', slot: 'R0_S3', type: 'AI', tag: 'B1F_PIT11003_PV', system: 'GEX', desc: 'GEX Duct Static Pressure', value: `${s.B1F_PIT11003.pv.toFixed(0)} Pa` },

      // 3 AO
      { addr: '%QW64', slot: 'R0_S1', type: 'AO', tag: 'B1F_P601_Freq_SP', system: 'PCW', desc: 'P-601 Frequency Setpoint', value: `${p.activeSpHz.toFixed(1)} Hz` },
      { addr: '%QW66', slot: 'R0_S1', type: 'AO', tag: 'B1F_FA11002A_Freq_SP', system: 'GEX', desc: 'FA-11002A Frequency Setpoint', value: `${fa.activeSpHz.toFixed(1)} Hz` },
      { addr: '%QW128', slot: 'R0_S4', type: 'AO', tag: 'B1F_TCV10602_CV', system: 'PCW', desc: 'CHW Valve Control Output', value: `${tcv.activeSpPct.toFixed(1)} %` },
    ];
  }, [plant]);

  const filtered = rows.filter((r) => {
    if (typeFilter !== 'ALL' && r.type !== typeFilter) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      r.addr.toLowerCase().includes(q) ||
      r.tag.toLowerCase().includes(q) ||
      r.desc.toLowerCase().includes(q)
    );
  });

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      {/* Hardware Rack Overview (BOQ Rev0.0 + IO List RA3) */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="text-sm font-bold text-white md:text-base">
                Cấu hình Phần cứng PLC S7-1200 (Theo BOQ GJS2501-PR-BOQ-046)
              </h2>
              <p className="text-xs text-slate-400">
                Rack 0 · 4 Modules · Không dùng HMI vật lý (Thay bằng Web SCADA PC &amp; Mobile)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs">
            <Server className="h-3.5 w-3.5 text-cyan-400" />
            <span className="font-mono text-slate-300">
              {sourceMode} · {plcHealth.endpoint}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {RACK_SLOTS.map((m) => (
            <div key={m.slot} className={`rounded-xl border p-3 ${m.accent}`}>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-white">{m.slot}</span>
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow shadow-emerald-400/50" />
              </div>
              <div className="mt-1 text-sm font-bold text-white">{m.name}</div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-300">{m.part}</div>
              <div className="mt-1.5 text-[11px] text-slate-400">{m.io}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Searchable 36-Point Live IO Table */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm địa chỉ %I, %Q, tag hoặc mô tả..."
              className="min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div className="flex gap-1.5">
            {(['ALL', 'DI', 'DO', 'AI', 'AO'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-bold ${
                  typeFilter === t
                    ? 'bg-cyan-600 text-white'
                    : 'border border-slate-700 bg-slate-950 text-slate-400'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
              <tr>
                <th className="px-2.5 py-2">Addr</th>
                <th className="px-2.5 py-2">Slot</th>
                <th className="px-2.5 py-2">Type</th>
                <th className="px-2.5 py-2">PLC Tag</th>
                <th className="px-2.5 py-2 hidden sm:table-cell">Mô tả</th>
                <th className="px-2.5 py-2 text-right">Live Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 font-mono">
              {filtered.map((r) => (
                <tr key={r.addr + r.tag} className="hover:bg-slate-800/40">
                  <td className="px-2.5 py-2 font-bold text-cyan-300">{r.addr}</td>
                  <td className="px-2.5 py-2 text-slate-400">{r.slot}</td>
                  <td className="px-2.5 py-2">
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-200">
                      {r.type}
                    </span>
                  </td>
                  <td className="px-2.5 py-2 text-white">{r.tag}</td>
                  <td className="px-2.5 py-2 font-sans text-slate-400 hidden sm:table-cell">{r.desc}</td>
                  <td className="px-2.5 py-2 text-right font-bold text-emerald-300">{r.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
