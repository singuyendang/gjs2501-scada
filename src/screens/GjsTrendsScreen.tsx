import React, { useState } from 'react';
import { Download, History, Radio } from 'lucide-react';
import { useGjsStore } from '../store/gjsStore.ts';

const PENS = [
  { key: 'B1F_DPT10601', label: 'DPT-10601 (bar)', color: '#2563eb' },
  { key: 'B1F_TT10601', label: 'TT-10601 (°C)', color: '#dc2626' },
  { key: 'B1F_TT10602', label: 'TT-10602 (°C)', color: '#ea580c' },
  { key: 'B1F_FIT10601', label: 'FIT-10601 (m³/h)', color: '#16a34a' },
  { key: 'B1F_PIT10601', label: 'PIT-10601 (bar)', color: '#0891b2' },
  { key: 'B1F_PIT11003', label: 'PIT-11003 (Pa)', color: '#7c3aed' },
  { key: 'B1F_P601_HZ', label: 'P-601 Freq (Hz)', color: '#0284c7' },
  { key: 'B1F_FA11002A_HZ', label: 'FA-11002A Freq (Hz)', color: '#db2777' },
  { key: 'B1F_TCV10602_POS', label: 'TCV-10602 Pos (%)', color: '#854d0e' },
];

export const GjsTrendsScreen: React.FC<{ mode: 'online' | 'history' }> = ({ mode }) => {
  const trends = useGjsStore((s) => s.plant.trends);
  const setActiveScreen = useGjsStore((s) => s.setActiveScreen);
  const [selected, setSelected] = useState<string[]>(['B1F_DPT10601', 'B1F_TT10601', 'B1F_FIT10601', 'B1F_P601_HZ']);

  const togglePen = (key: string) =>
    setSelected((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  const pts = trends.slice(-120);
  const W = 900;
  const H = 310;
  const padL = 52;
  const padR = 20;
  const padT = 18;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const exportCsv = () => {
    const hdr = ['Time', ...selected];
    const rows = pts.map((p) => [p.timeLabel, ...selected.map((k) => (p.values[k] ?? '').toString())].join(','));
    const blob = new Blob([[hdr.join(','), ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GJS2501_Trend_${new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-')}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-2.5 md:p-3 space-y-2.5 pb-20 md:pb-4 font-mono text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-sm font-bold text-white">
          GJS2501 WinCC TrendControl — {mode === 'online' ? 'Online Trend (`Scr_OnlineTrend`)' : 'Historical Trend (`Scr_HistoricalTrend`)'}
        </h1>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setActiveScreen(mode === 'online' ? 'gjs_trend_history' : 'gjs_trend_online')}
            className="px-2.5 py-1.5 rounded bg-blue-700 hover:bg-blue-600 text-white font-bold flex items-center gap-1 cursor-pointer"
          >
            {mode === 'online' ? <History className="w-3.5 h-3.5" /> : <Radio className="w-3.5 h-3.5" />}
            {mode === 'online' ? 'Historical Mode' : 'Online Live'}
          </button>
          <button
            onClick={exportCsv}
            className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-cyan-200 font-bold flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>
      </div>

      {/* Pen Selector Chips */}
      <div className="flex flex-wrap gap-1.5 bg-[#0f1a2d] border border-[#223552] rounded p-2">
        {PENS.map((pen) => {
          const active = selected.includes(pen.key);
          const latest = pts[pts.length - 1]?.values[pen.key];
          return (
            <button
              key={pen.key}
              onClick={() => togglePen(pen.key)}
              className={`px-2 py-1 rounded border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition ${
                active
                  ? 'bg-white text-slate-900 border-slate-400 shadow-xs'
                  : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: pen.color }} />
              <span>{pen.label}</span>
              {latest !== undefined && <span className="text-[10px] opacity-80">[{latest.toFixed(1)}]</span>}
            </button>
          );
        })}
      </div>

      {/* Authentic WinCC Light-Grid Chart Panel */}
      <div className="bg-[#f8fafc] border-2 border-[#475569] rounded p-2 overflow-x-auto shadow-inner">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[640px] h-auto">
          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const y = padT + frac * plotH;
            return (
              <g key={frac}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#cbd5e1" strokeWidth={1} strokeDasharray="3 3" />
                <text x={padL - 6} y={y + 4} textAnchor="end" fill="#334155" fontSize="10" fontWeight="700">
                  {Math.round((1 - frac) * 100)}%
                </text>
              </g>
            );
          })}
          <rect x={padL} y={padT} width={plotW} height={plotH} fill="none" stroke="#475569" strokeWidth={1.2} />

          {pts.length >= 2 &&
            selected.map((key) => {
              const pen = PENS.find((p) => p.key === key);
              if (!pen) return null;
              const vals = pts.map((p) => p.values[key] ?? 0);
              const lo = Math.min(...vals);
              const hi = Math.max(...vals);
              const span = Math.max(hi - lo, 1);
              const yMin = lo - span * 0.2;
              const yMax = hi + span * 0.2;
              const poly = pts
                .map((p, idx) => {
                  const x = padL + (idx / Math.max(1, pts.length - 1)) * plotW;
                  const y = padT + (1 - ((p.values[key] ?? 0) - yMin) / (yMax - yMin)) * plotH;
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ');
              return <polyline key={key} fill="none" stroke={pen.color} strokeWidth={2.2} points={poly} />;
            })}

          <text x={padL} y={H - 8} fill="#475569" fontSize="10" fontWeight="700">{pts[0]?.timeLabel ?? '--:--:--'}</text>
          <text x={padL + plotW / 2} y={H - 8} textAnchor="middle" fill="#0f172a" fontSize="10" fontWeight="800">
            Normalized Multi-Pen Trend ({pts.length} samples · 1s interval)
          </text>
          <text x={W - padR} y={H - 8} textAnchor="end" fill="#475569" fontSize="10" fontWeight="700">
            {pts[pts.length - 1]?.timeLabel ?? '--:--:--'}
          </text>
        </svg>
      </div>
    </div>
  );
};
