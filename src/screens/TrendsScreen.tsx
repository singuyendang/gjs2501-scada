import React from 'react';
import { Download } from 'lucide-react';
import { useGjsStore } from '../store/gjsStore';

function buildPath(values: number[], min: number, max: number, width: number, height: number): string {
  if (values.length < 2) return '';
  const span = Math.max(0.001, max - min);
  return values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * width;
      const norm = Math.max(0, Math.min(1, (v - min) / span));
      const y = height - norm * height;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

export const TrendsScreen: React.FC = () => {
  const trends = useGjsStore((s) => s.trends);

  const exportCsv = () => {
    const header =
      'Timestamp,FIT10601_m3h,TT10601_C,TT10602_C,PIT10601_barg,DPT10601_bar,P601_Hz,TCV10602_Pct,PIT11003_Pa,FA11002A_Hz';
    const rows = trends.map((t) =>
      [
        new Date(t.ts).toISOString(),
        t.B1F_FIT10601,
        t.B1F_TT10601,
        t.B1F_TT10602,
        t.B1F_PIT10601,
        t.B1F_DPT10601,
        t.B1F_P601_Hz,
        t.B1F_TCV10602_PV,
        t.B1F_PIT11003,
        t.B1F_FA11002A_Hz,
      ].join(','),
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GJS2501_trends_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const last = trends[trends.length - 1];

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-white md:text-lg">
            Biểu đồ Thời gian thực (Live Historian Trends)
          </h2>
          <p className="text-xs text-slate-400">
            Lưu đệm {trends.length} mẫu gần nhất (1s/mẫu) · Hỗ trợ xuất file CSV báo cáo vận hành.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="flex min-h-[40px] items-center gap-2 rounded-xl bg-cyan-600 px-3.5 text-xs font-bold text-white hover:bg-cyan-500"
        >
          <Download className="h-4 w-4" /> Xuất CSV
        </button>
      </div>

      {/* Chart 1: PCW Temperature & Valve */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-cyan-300">PCW — Nhiệt độ Cấp/Hồi &amp; Van TCV-10602</h3>
          <div className="flex flex-wrap gap-3 font-mono text-xs">
            <span className="text-cyan-300">● TT-10601: {last?.B1F_TT10601.toFixed(1)}°C</span>
            <span className="text-orange-400">● TT-10602: {last?.B1F_TT10602.toFixed(1)}°C</span>
            <span className="text-emerald-400">● TCV-10602: {last?.B1F_TCV10602_PV.toFixed(1)}%</span>
          </div>
        </div>
        <svg viewBox="0 0 800 180" className="h-44 w-full rounded-xl bg-slate-950 p-2">
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1="0" y1={180 * f} x2="800" y2={180 * f} stroke="#1e293b" strokeDasharray="4 4" />
          ))}
          <path d={buildPath(trends.map((t) => t.B1F_TT10601), 0, 50, 800, 170)} fill="none" stroke="#22d3ee" strokeWidth="2.5" />
          <path d={buildPath(trends.map((t) => t.B1F_TT10602), 0, 50, 800, 170)} fill="none" stroke="#fb923c" strokeWidth="2.5" />
          <path d={buildPath(trends.map((t) => t.B1F_TCV10602_PV), 0, 100, 800, 170)} fill="none" stroke="#34d399" strokeWidth="2" strokeDasharray="5 3" />
        </svg>
      </div>

      {/* Chart 2: PCW Diff Pressure & Pump P-601 */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-blue-300">PCW — Chênh áp DPT-10601, Lưu lượng &amp; Bơm P-601</h3>
          <div className="flex flex-wrap gap-3 font-mono text-xs">
            <span className="text-blue-400">● DPT-10601: {last?.B1F_DPT10601.toFixed(2)} bar</span>
            <span className="text-indigo-300">● FIT-10601: {last?.B1F_FIT10601.toFixed(1)} m³/h</span>
            <span className="text-emerald-300">● P-601: {last?.B1F_P601_Hz.toFixed(1)} Hz</span>
          </div>
        </div>
        <svg viewBox="0 0 800 180" className="h-44 w-full rounded-xl bg-slate-950 p-2">
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1="0" y1={180 * f} x2="800" y2={180 * f} stroke="#1e293b" strokeDasharray="4 4" />
          ))}
          <path d={buildPath(trends.map((t) => t.B1F_DPT10601), 0, 6, 800, 170)} fill="none" stroke="#60a5fa" strokeWidth="2.5" />
          <path d={buildPath(trends.map((t) => t.B1F_FIT10601), 0, 40, 800, 170)} fill="none" stroke="#a5b4fc" strokeWidth="2" />
          <path d={buildPath(trends.map((t) => t.B1F_P601_Hz), 0, 55, 800, 170)} fill="none" stroke="#34d399" strokeWidth="2.5" />
        </svg>
      </div>

      {/* Chart 3: GEX Duct Pressure & Fan FA-11002A */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-amber-300">EXH / GEX — Áp suất âm Ống thải &amp; Quạt FA-11002A</h3>
          <div className="flex flex-wrap gap-3 font-mono text-xs">
            <span className="text-amber-300">● PIT-11003: {last?.B1F_PIT11003.toFixed(0)} Pa</span>
            <span className="text-emerald-400">● FA-11002A: {last?.B1F_FA11002A_Hz.toFixed(1)} Hz</span>
          </div>
        </div>
        <svg viewBox="0 0 800 180" className="h-44 w-full rounded-xl bg-slate-950 p-2">
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1="0" y1={180 * f} x2="800" y2={180 * f} stroke="#1e293b" strokeDasharray="4 4" />
          ))}
          <path d={buildPath(trends.map((t) => t.B1F_PIT11003), -2000, 0, 800, 170)} fill="none" stroke="#fbbf24" strokeWidth="2.5" />
          <path d={buildPath(trends.map((t) => t.B1F_FA11002A_Hz), 0, 55, 800, 170)} fill="none" stroke="#34d399" strokeWidth="2.5" />
        </svg>
      </div>
    </div>
  );
};
