import React from 'react';
import {
  AlertTriangle,
  Gauge,
  Lock,
  Power,
  RotateCcw,
  Sliders,
  Unlock,
  X,
} from 'lucide-react';
import { useGjsStore } from '../../store/gjsStore';

export const FaceplateModal: React.FC = () => {
  const selectedTag = useGjsStore((s) => s.selectedTag);
  const openFaceplate = useGjsStore((s) => s.openFaceplate);
  const plant = useGjsStore((s) => s.plant);

  const setVfdMode = useGjsStore((s) => s.setVfdMode);
  const setVfdStart = useGjsStore((s) => s.setVfdStart);
  const setVfdManualHz = useGjsStore((s) => s.setVfdManualHz);
  const setVfdRemote = useGjsStore((s) => s.setVfdRemote);
  const setVfdFaultInject = useGjsStore((s) => s.setVfdFaultInject);
  const clearVfdFault = useGjsStore((s) => s.clearVfdFault);

  const setCvalMode = useGjsStore((s) => s.setCvalMode);
  const setCvalManualPct = useGjsStore((s) => s.setCvalManualPct);

  const setXvalMode = useGjsStore((s) => s.setXvalMode);
  const setXvalCmd = useGjsStore((s) => s.setXvalCmd);

  const setPidSetpoint = useGjsStore((s) => s.setPidSetpoint);
  const setPidTuning = useGjsStore((s) => s.setPidTuning);

  if (!selectedTag) return null;

  const vfd = plant.vfds[selectedTag];
  const cval = plant.cvals[selectedTag];
  const xval = plant.xvals[selectedTag];
  const sensor = plant.sensors[selectedTag];

  // Associated PID loop if any
  const linkedPid = Object.values(plant.pids).find(
    (p) => p.outTag === selectedTag || p.pvTag === selectedTag,
  );

  if (!vfd && !cval && !xval && !sensor) return null;

  const title = vfd?.label ?? cval?.label ?? xval?.label ?? sensor?.label ?? selectedTag;
  const systemBadge = vfd?.system ?? cval?.system ?? xval?.system ?? sensor?.system ?? 'PCW';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm md:items-center md:p-4"
      onClick={() => openFaceplate(null)}
    >
      <div
        className="max-h-[90vh] w-full overflow-y-auto rounded-t-2xl border border-slate-700 bg-slate-900 shadow-2xl md:max-w-lg md:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="flex justify-center pt-2 md:hidden">
          <div className="h-1.5 w-12 rounded-full bg-slate-700" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-4 py-3 md:px-5">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                  systemBadge === 'PCW'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {systemBadge}
              </span>
              <span className="font-mono text-xs text-slate-400">{selectedTag}</span>
            </div>
            <h2 className="mt-1 text-base font-bold text-white">{title}</h2>
            {vfd && <p className="text-xs text-slate-400">{vfd.location} · {vfd.ratedSpec}</p>}
            {xval && <p className="text-xs text-slate-400">{xval.role}</p>}
          </div>
          <button
            type="button"
            onClick={() => openFaceplate(null)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
            aria-label="Đóng Faceplate"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-4 pb-6 md:p-5">
          {/* === VFD FACEPLATE === */}
          {vfd && (
            <>
              {/* Local Lock Warning Banner */}
              {!vfd.remote && (
                <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/50 bg-rose-500/15 p-3 text-xs text-rose-200">
                  <Lock className="h-4 w-4 shrink-0 text-rose-400" />
                  <div>
                    <div className="font-bold">KHÓA LOCAL ({vfd.io.rem} = FALSE)</div>
                    <div>
                      Chuyển mạch tủ điện đang ở vị trí LOCAL. Lệnh điều khiển từ SCADA bị khóa.
                      Chuyển sang REMOTE bên dưới để vận hành từ xa.
                    </div>
                  </div>
                </div>
              )}

              {/* Live Metrics Grid */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-center">
                  <div className="text-[10px] uppercase text-slate-400">Trạng thái</div>
                  <div
                    className={`mt-1 text-sm font-bold ${
                      vfd.faulted
                        ? 'text-rose-400'
                        : vfd.runFb
                          ? 'text-emerald-400'
                          : 'text-slate-400'
                    }`}
                  >
                    {vfd.faulted ? 'FAULT' : vfd.runFb ? 'RUNNING' : 'STOPPED'}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-center">
                  <div className="text-[10px] uppercase text-slate-400">Tần số FB</div>
                  <div className="mt-1 font-mono text-sm font-bold text-cyan-300 tabular-nums">
                    {vfd.freqFbHz.toFixed(1)} Hz
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-center">
                  <div className="text-[10px] uppercase text-slate-400">Công suất</div>
                  <div className="mt-1 font-mono text-sm font-bold text-amber-300 tabular-nums">
                    {vfd.powerKw.toFixed(1)} kW
                  </div>
                </div>
              </div>

              {/* Mode Selector */}
              <div>
                <div className="mb-1.5 text-xs font-semibold text-slate-300">Chế độ vận hành</div>
                <div className="grid grid-cols-2 gap-2">
                  {(['AUTO', 'MANUAL'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      disabled={!vfd.remote}
                      onClick={() => setVfdMode(vfd.tag, m)}
                      className={`min-h-[44px] rounded-xl border text-sm font-bold transition ${
                        vfd.mode === m
                          ? 'border-cyan-500 bg-cyan-500/20 text-cyan-200'
                          : 'border-slate-700 bg-slate-800 text-slate-400 hover:text-white'
                      } disabled:cursor-not-allowed disabled:opacity-40`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {/* Manual Start / Stop (1-coil STT_STP) */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs text-slate-300">
                  <span className="font-semibold">Điều khiển Thủ công (1-Coil {vfd.io.sttStp})</span>
                  {vfd.mode === 'AUTO' && <span className="text-[11px] text-amber-400">Chuyển MANUAL để bấm</span>}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!vfd.remote || vfd.mode !== 'MANUAL'}
                    onClick={() => setVfdStart(vfd.tag, true)}
                    className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-bold text-white shadow hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <Power className="h-4 w-4" /> START
                  </button>
                  <button
                    type="button"
                    disabled={!vfd.remote || vfd.mode !== 'MANUAL'}
                    onClick={() => setVfdStart(vfd.tag, false)}
                    className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-rose-600 text-sm font-bold text-white shadow hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <Power className="h-4 w-4" /> STOP
                  </button>
                </div>
              </div>

              {/* Manual Frequency Slider */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-300">
                    Manual Frequency SP ({vfd.minHz}–{vfd.maxHz} Hz)
                  </span>
                  <span className="font-mono font-bold text-cyan-300 tabular-nums">
                    {vfd.manualSpHz.toFixed(1)} Hz
                  </span>
                </div>
                <input
                  type="range"
                  min={vfd.minHz}
                  max={vfd.maxHz}
                  step={0.5}
                  disabled={!vfd.remote}
                  value={vfd.manualSpHz}
                  onChange={(e) => setVfdManualHz(vfd.tag, parseFloat(e.target.value))}
                  className="mt-2 h-2 w-full cursor-pointer accent-cyan-500 disabled:opacity-40"
                />
                <div className="mt-1 flex justify-between text-[10px] font-mono text-slate-500">
                  <span>Active SP: {vfd.activeSpHz.toFixed(1)} Hz</span>
                  <span>Run Hours: {vfd.runHours} h</span>
                </div>
              </div>

              {/* Field Hardware Simulation Controls (REM Selector + Fault Inject/Reset) */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Chuyển mạch Tủ điện &amp; Sự cố (HIL)
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setVfdRemote(vfd.tag, !vfd.remote)}
                    className={`flex min-h-[40px] items-center justify-center gap-1 rounded-lg border text-xs font-bold ${
                      vfd.remote
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-rose-500/50 bg-rose-500/20 text-rose-200'
                    }`}
                  >
                    {vfd.remote ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                    {vfd.remote ? 'REMOTE' : 'LOCAL'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setVfdFaultInject(vfd.tag, !vfd.hwFault)}
                    className={`flex min-h-[40px] items-center justify-center gap-1 rounded-lg border text-xs font-bold ${
                      vfd.hwFault
                        ? 'border-rose-500 bg-rose-600 text-white'
                        : 'border-slate-700 bg-slate-800 text-slate-300'
                    }`}
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {vfd.hwFault ? 'FLT ON' : 'Test FLT'}
                  </button>
                  <button
                    type="button"
                    onClick={() => clearVfdFault(vfd.tag)}
                    className="flex min-h-[40px] items-center justify-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 text-xs font-bold text-amber-300 hover:bg-amber-500/25"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset
                  </button>
                </div>
              </div>

              {/* IO Map */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-[11px] font-mono text-slate-400">
                <div className="mb-1 font-sans text-xs font-semibold text-slate-300">Địa chỉ IO S7-1217C</div>
                <div className="grid grid-cols-2 gap-1">
                  <span>REM: {vfd.io.rem}</span>
                  <span>FLT: {vfd.io.flt}</span>
                  <span>RUN: {vfd.io.run}</span>
                  <span>STT_STP: {vfd.io.sttStp}</span>
                  <span>Freq_SP: {vfd.io.freqSp}</span>
                  <span>Freq_FB: {vfd.io.freqFb}</span>
                </div>
              </div>
            </>
          )}

          {/* === MODULATING VALVE FACEPLATE (TCV-10602) === */}
          {cval && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-center">
                  <div className="text-[10px] uppercase text-slate-400">Độ mở Thực (PV)</div>
                  <div className="mt-1 font-mono text-xl font-bold text-cyan-300 tabular-nums">
                    {cval.pvPct.toFixed(1)}%
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-center">
                  <div className="text-[10px] uppercase text-slate-400">Lệnh Mở (CV)</div>
                  <div className="mt-1 font-mono text-xl font-bold text-emerald-300 tabular-nums">
                    {cval.activeSpPct.toFixed(1)}%
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(['AUTO', 'MANUAL'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setCvalMode(cval.tag, m)}
                    className={`min-h-[44px] rounded-xl border text-sm font-bold ${
                      cval.mode === m
                        ? 'border-cyan-500 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-700 bg-slate-800 text-slate-400'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-slate-300">Manual Opening (%)</span>
                  <span className="font-mono font-bold text-cyan-300">{cval.manualSpPct.toFixed(0)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  disabled={cval.mode !== 'MANUAL'}
                  value={cval.manualSpPct}
                  onChange={(e) => setCvalManualPct(cval.tag, parseFloat(e.target.value))}
                  className="mt-2 h-2 w-full cursor-pointer accent-cyan-500 disabled:opacity-40"
                />
                <div className="mt-2 text-[11px] font-mono text-slate-400">
                  CV: {cval.io.cv} · PV: {cval.io.pv}
                </div>
              </div>
            </>
          )}

          {/* === ON/OFF VALVE FACEPLATE (XV-10601..10604) === */}
          {xval && (
            <>
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-center">
                <div className="text-xs text-slate-400">Trạng thái Hành trình Van</div>
                <div
                  className={`mt-1 text-2xl font-bold ${
                    xval.openFb ? 'text-emerald-400' : 'text-slate-300'
                  }`}
                >
                  {xval.openFb ? 'OPEN (ĐANG MỞ)' : 'CLOSED (ĐANG ĐÓNG)'}
                </div>
              </div>

              {!xval.manualOnly ? (
                <div className="grid grid-cols-2 gap-2">
                  {(['AUTO', 'MANUAL'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setXvalMode(xval.tag, m)}
                      className={`min-h-[44px] rounded-xl border text-sm font-bold ${
                        xval.mode === m
                          ? 'border-cyan-500 bg-cyan-500/20 text-cyan-200'
                          : 'border-slate-700 bg-slate-800 text-slate-400'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-200">
                  Van thao tác thủ công (Manual Only theo P&amp;ID PCW-001) — không chạy tự động.
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={xval.mode !== 'MANUAL'}
                  onClick={() => setXvalCmd(xval.tag, true)}
                  className="min-h-[46px] rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-35"
                >
                  OPEN VALVE
                </button>
                <button
                  type="button"
                  disabled={xval.mode !== 'MANUAL'}
                  onClick={() => setXvalCmd(xval.tag, false)}
                  className="min-h-[46px] rounded-xl bg-slate-700 text-sm font-bold text-white hover:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-35"
                >
                  CLOSE VALVE
                </button>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 text-[11px] font-mono text-slate-400">
                OCMD: {xval.io.ocmd} · CCMD: {xval.io.ccmd} · OPN: {xval.io.opn} · CLS: {xval.io.cls}
              </div>
            </>
          )}

          {/* === ANALOG SENSOR FACEPLATE === */}
          {sensor && (
            <>
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-center">
                <div className="flex items-center justify-center gap-1.5 text-xs text-slate-400">
                  <Gauge className="h-4 w-4 text-cyan-400" />
                  <span>Giá trị đo hiện tại (PV)</span>
                </div>
                <div className="mt-1 font-mono text-3xl font-bold text-cyan-300 tabular-nums">
                  {sensor.pv.toFixed(sensor.unit === 'Pa' ? 0 : 2)}{' '}
                  <span className="text-base font-normal text-slate-400">{sensor.unit}</span>
                </div>
                <div className="mt-1 font-mono text-xs text-slate-500">
                  Raw AI: {sensor.rawValue} / 27648 · {sensor.io} ({sensor.slot})
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 text-center text-xs font-mono">
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2">
                  <div className="text-[10px] text-rose-300">HH</div>
                  <div className="font-bold text-white">{sensor.hhSp}</div>
                </div>
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2">
                  <div className="text-[10px] text-amber-300">H</div>
                  <div className="font-bold text-white">{sensor.hSp}</div>
                </div>
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2">
                  <div className="text-[10px] text-amber-300">L</div>
                  <div className="font-bold text-white">{sensor.lSp}</div>
                </div>
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2">
                  <div className="text-[10px] text-rose-300">LL</div>
                  <div className="font-bold text-white">{sensor.llSp}</div>
                </div>
              </div>
            </>
          )}

          {/* === LINKED PID CONTROLLER TUNING === */}
          {linkedPid && (
            <div className="rounded-xl border border-cyan-500/30 bg-cyan-950/20 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-300">
                  <Sliders className="h-3.5 w-3.5" />
                  <span>{linkedPid.label}</span>
                </div>
                <span className="font-mono text-xs text-emerald-300">
                  OUT: {linkedPid.output.toFixed(1)} {linkedPid.outUnit}
                </span>
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">Setpoint ({linkedPid.unit})</span>
                  <span className="font-mono font-bold text-white tabular-nums">
                    {linkedPid.setpoint.toFixed(linkedPid.unit === 'Pa' ? 0 : 1)} {linkedPid.unit}
                  </span>
                </div>
                <input
                  type="range"
                  min={linkedPid.spMin}
                  max={linkedPid.spMax}
                  step={linkedPid.unit === 'Pa' ? 25 : 0.1}
                  value={linkedPid.setpoint}
                  onChange={(e) => setPidSetpoint(linkedPid.tag, parseFloat(e.target.value))}
                  className="mt-1.5 h-2 w-full cursor-pointer accent-cyan-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
                  <span className="text-[10px] text-slate-400">Kp Gain</span>
                  <input
                    type="number"
                    step={linkedPid.unit === 'Pa' ? 0.005 : 0.5}
                    value={linkedPid.kp}
                    onChange={(e) =>
                      setPidTuning(linkedPid.tag, Math.max(0.001, parseFloat(e.target.value) || 0.1), linkedPid.ti)
                    }
                    className="mt-0.5 w-full bg-transparent font-mono text-sm font-bold text-white focus:outline-none"
                  />
                </label>
                <label className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
                  <span className="text-[10px] text-slate-400">Ti (sec)</span>
                  <input
                    type="number"
                    step={1}
                    value={linkedPid.ti}
                    onChange={(e) =>
                      setPidTuning(linkedPid.tag, linkedPid.kp, Math.max(1, parseFloat(e.target.value) || 5))
                    }
                    className="mt-0.5 w-full bg-transparent font-mono text-sm font-bold text-white focus:outline-none"
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
