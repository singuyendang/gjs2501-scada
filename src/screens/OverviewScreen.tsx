import React from 'react';
import {
  ArrowRight,
  Droplets,
  Flame,
  Gauge,
  Lock,
  Power,
  Sliders,
  Thermometer,
  Wind,
} from 'lucide-react';
import { useGjsStore } from '../store/gjsStore';

export const OverviewScreen: React.FC = () => {
  const plant = useGjsStore((s) => s.plant);
  const setScreen = useGjsStore((s) => s.setScreen);
  const openFaceplate = useGjsStore((s) => s.openFaceplate);
  const setSystemEnable = useGjsStore((s) => s.setSystemEnable);
  const setProcessDisturbance = useGjsStore((s) => s.setProcessDisturbance);

  const p601 = plant.vfds.B1F_P601;
  const fa11002 = plant.vfds.B1F_FA11002A;
  const tcv = plant.cvals.B1F_TCV10602;
  const fit = plant.sensors.B1F_FIT10601;
  const ttSup = plant.sensors.B1F_TT10601;
  const ttRet = plant.sensors.B1F_TT10602;
  const pitPcw = plant.sensors.B1F_PIT10601;
  const dptPcw = plant.sensors.B1F_DPT10601;
  const pitGex = plant.sensors.B1F_PIT11003;

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      {/* Top KPI Banner */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => openFaceplate('B1F_TT10601')}
          className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 text-left transition hover:border-cyan-500/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Nhiệt độ Cấp PCW</span>
            <Thermometer className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-white tabular-nums">
            {ttSup.pv.toFixed(1)} <span className="text-sm font-normal text-slate-400">°C</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            SP: {plant.pids.B1F_TCV10602_PID.setpoint.toFixed(1)}°C · Hồi: {ttRet.pv.toFixed(1)}°C
          </div>
        </button>

        <button
          type="button"
          onClick={() => openFaceplate('B1F_DPT10601')}
          className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 text-left transition hover:border-cyan-500/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Chênh áp PCW (DPT)</span>
            <Gauge className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {dptPcw.pv.toFixed(2)} <span className="text-sm font-normal text-slate-400">bar</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Lưu lượng: {fit.pv.toFixed(1)} m³/h · PIT: {pitPcw.pv.toFixed(2)} barg
          </div>
        </button>

        <button
          type="button"
          onClick={() => openFaceplate('B1F_PIT11003')}
          className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 text-left transition hover:border-amber-500/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Áp suất Ống thải EXH</span>
            <Wind className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-amber-300 tabular-nums">
            {pitGex.pv.toFixed(0)} <span className="text-sm font-normal text-slate-400">Pa</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            SP: {plant.pids.B1F_FA11002A_PID.setpoint.toFixed(0)} Pa · Lọc: {plant.dpg11005Pa.toFixed(0)} Pa
          </div>
        </button>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Tổng Công suất Điện</span>
            <Flame className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-emerald-300 tabular-nums">
            {(p601.powerKw + fa11002.powerKw).toFixed(1)}{' '}
            <span className="text-sm font-normal text-slate-400">kW</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            P-601: {p601.powerKw.toFixed(1)} kW · FA-11002A: {fa11002.powerKw.toFixed(1)} kW
          </div>
        </div>
      </div>

      {/* Two Main Systems: PCW (Indoor Floor 1) & EXH/GEX (Ceiling Floor 1) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* PCW Card */}
        <section className="rounded-2xl border border-cyan-500/25 bg-slate-900/90 p-4 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
                <Droplets className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white md:text-base">
                  Hệ Nước làm mát PCW (Tầng 1 — Trong nhà)
                </h2>
                <p className="text-xs text-slate-400">
                  Machine Room · Plate HX E-601 (458 kW) · Tank TK-601 (1000L)
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSystemEnable('PCW', !plant.pcwSystemEnable)}
                className={`flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 text-xs font-bold ${
                  plant.pcwSystemEnable
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-700 bg-slate-800 text-slate-400'
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                {plant.pcwSystemEnable ? 'SYS ON' : 'SYS OFF'}
              </button>
              <button
                type="button"
                onClick={() => setScreen('pcw')}
                className="flex min-h-[36px] items-center gap-1 rounded-lg bg-cyan-600 px-3 text-xs font-bold text-white hover:bg-cyan-500"
              >
                P&amp;ID <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {/* P-601 Tile */}
            <button
              type="button"
              onClick={() => openFaceplate('B1F_P601')}
              className="relative rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-left transition hover:border-cyan-500/50"
            >
              {!p601.remote && (
                <span className="absolute right-2 top-2 flex items-center gap-1 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  <Lock className="h-3 w-3" /> LOCAL
                </span>
              )}
              <div className="text-xs font-semibold text-slate-300">P-601 Bơm tuần hoàn VSD</div>
              <div className="mt-1 flex items-baseline justify-between">
                <span
                  className={`text-sm font-bold ${
                    p601.faulted ? 'text-rose-400' : p601.runFb ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  {p601.faulted ? 'FAULT' : p601.runFb ? 'RUNNING' : 'STOPPED'}
                </span>
                <span className="font-mono text-base font-bold text-cyan-300 tabular-nums">
                  {p601.freqFbHz.toFixed(1)} Hz
                </span>
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Mode: {p601.mode} · 24 m³/h @ 40 mH2O
              </div>
            </button>

            {/* TCV-10602 Tile */}
            <button
              type="button"
              onClick={() => openFaceplate('B1F_TCV10602')}
              className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-left transition hover:border-cyan-500/50"
            >
              <div className="text-xs font-semibold text-slate-300">TCV-10602 Van CHW hồi</div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="text-sm font-bold text-cyan-300">{tcv.mode}</span>
                <span className="font-mono text-base font-bold text-white tabular-nums">
                  {tcv.pvPct.toFixed(1)}%
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-cyan-500 transition-all"
                  style={{ width: `${tcv.pvPct}%` }}
                />
              </div>
            </button>
          </div>

          {/* 4 ON/OFF Valves Quick Pills */}
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {Object.values(plant.xvals).map((xv) => (
              <button
                key={xv.tag}
                type="button"
                onClick={() => openFaceplate(xv.tag)}
                className="rounded-xl border border-slate-800 bg-slate-950/60 px-2.5 py-2 text-left transition hover:border-cyan-500/40"
              >
                <div className="font-mono text-[11px] font-bold text-slate-200">
                  {xv.tag.replace('B1F_', '')}
                </div>
                <div
                  className={`mt-0.5 text-[11px] font-bold ${
                    xv.openFb ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                >
                  {xv.openFb ? 'OPEN' : 'CLOSED'}
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* GEX / EXH Card */}
        <section className="rounded-2xl border border-amber-500/25 bg-slate-900/90 p-4 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                <Wind className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white md:text-base">
                  Hệ Quạt thải EXH / GEX (Tầng 1 — Trên trần)
                </h2>
                <p className="text-xs text-slate-400">
                  Dọc ống thải trần Tầng 1 → Lọc Carbon F-11002A → Ngoài trời
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSystemEnable('GEX', !plant.gexSystemEnable)}
                className={`flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 text-xs font-bold ${
                  plant.gexSystemEnable
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-700 bg-slate-800 text-slate-400'
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                {plant.gexSystemEnable ? 'SYS ON' : 'SYS OFF'}
              </button>
              <button
                type="button"
                onClick={() => setScreen('gex')}
                className="flex min-h-[36px] items-center gap-1 rounded-lg bg-amber-600 px-3 text-xs font-bold text-white hover:bg-amber-500"
              >
                P&amp;ID <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {/* FA-11002A Tile */}
            <button
              type="button"
              onClick={() => openFaceplate('B1F_FA11002A')}
              className="relative rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-left transition hover:border-amber-500/50"
            >
              {!fa11002.remote && (
                <span className="absolute right-2 top-2 flex items-center gap-1 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  <Lock className="h-3 w-3" /> LOCAL
                </span>
              )}
              <div className="text-xs font-semibold text-slate-300">FA-11002A Quạt hút VSD</div>
              <div className="mt-1 flex items-baseline justify-between">
                <span
                  className={`text-sm font-bold ${
                    fa11002.faulted
                      ? 'text-rose-400'
                      : fa11002.runFb
                        ? 'text-emerald-400'
                        : 'text-slate-400'
                  }`}
                >
                  {fa11002.faulted ? 'FAULT' : fa11002.runFb ? 'RUNNING' : 'STOPPED'}
                </span>
                <span className="font-mono text-base font-bold text-amber-300 tabular-nums">
                  {fa11002.freqFbHz.toFixed(1)} Hz
                </span>
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Mode: {fa11002.mode} · 73,116 m³/h @ 1,700 Pa
              </div>
            </button>

            {/* Carbon Filter & Local Gauges */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="text-xs font-semibold text-slate-300">Lọc Carbon F-11002A</div>
              <div className="mt-1 flex items-baseline justify-between font-mono">
                <span className="text-xs text-slate-400">DPG-11005</span>
                <span className="text-sm font-bold text-white tabular-nums">
                  {plant.dpg11005Pa.toFixed(0)} Pa
                </span>
              </div>
              <div className="mt-1 flex items-baseline justify-between font-mono">
                <span className="text-xs text-slate-400">PG-11006 Hút</span>
                <span className="text-sm font-bold text-amber-300 tabular-nums">
                  {plant.pg11006Pa.toFixed(0)} Pa
                </span>
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                4 nhánh hút: CMP · Clean · Plating · PCBA
              </div>
            </div>
          </div>

          {/* 3D Shortcut Banner */}
          <button
            type="button"
            onClick={() => setScreen('plant3d')}
            className="mt-3 flex w-full items-center justify-between rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-2.5 text-left transition hover:bg-indigo-500/20"
          >
            <div>
              <div className="text-xs font-bold text-indigo-300">
                Xem Mô hình 3D Nhà xưởng Tầng 1 (PCW Trong nhà + Ống EXH Trên trần)
              </div>
              <div className="text-[11px] text-slate-400">
                Chạm trực tiếp vào bơm P-601 hoặc quạt FA-11002A trên mô hình 3D để điều khiển
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-indigo-300" />
          </button>
        </section>
      </div>

      {/* Live Process Disturbance Sandbox */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
        <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-300">
          <Sliders className="h-4 w-4 text-cyan-400" />
          <span>Bảng tạo Nhiễu Quá trình (Kiểm thử đáp ứng 3 vòng PID)</span>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Tải nhiệt phòng sản xuất PCW</span>
              <span className="font-mono font-bold text-cyan-300">{plant.pcwHeatLoadPct}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={100}
              value={plant.pcwHeatLoadPct}
              onChange={(e) => setProcessDisturbance('pcwHeatLoadPct', Number(e.target.value))}
              className="mt-1.5 h-2 w-full cursor-pointer accent-cyan-500"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Nhiệt độ CHW đầu vào E-601</span>
              <span className="font-mono font-bold text-blue-300">{plant.chwsTempC.toFixed(1)} °C</span>
            </div>
            <input
              type="range"
              min={5}
              max={14}
              step={0.2}
              value={plant.chwsTempC}
              onChange={(e) => setProcessDisturbance('chwsTempC', Number(e.target.value))}
              className="mt-1.5 h-2 w-full cursor-pointer accent-blue-500"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Độ nghẹt Lọc Carbon F-11002A</span>
              <span className="font-mono font-bold text-amber-300">{plant.gexFilterClogPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={95}
              value={plant.gexFilterClogPct}
              onChange={(e) => setProcessDisturbance('gexFilterClogPct', Number(e.target.value))}
              className="mt-1.5 h-2 w-full cursor-pointer accent-amber-500"
            />
          </div>
        </div>
      </section>
    </div>
  );
};
