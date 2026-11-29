import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Clock,
  Cpu,
  LogIn,
  LogOut,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  User,
} from 'lucide-react';
import { useGjsStore } from '../../store/gjsStore.ts';
import { useAuthStore } from '../../store/authStore.ts';

function formatRealClock(d: Date): { date: string; time: string } {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return { date: `${dd}/${mm}/${yyyy}`, time: `${hh}:${mi}:${ss}` };
}

export const ScadaTopBar: React.FC = () => {
  const simTimeSec = useGjsStore((s) => s.plant.simTimeSec);
  const sandbox = useGjsStore((s) => s.plant.sandbox);
  const alarms = useGjsStore((s) => s.plant.alarms);
  const activeScreen = useGjsStore((s) => s.activeScreen);
  const sandboxOpen = useGjsStore((s) => s.sandboxOpen);
  const setSandboxOpen = useGjsStore((s) => s.setSandboxOpen);
  const updateSandbox = useGjsStore((s) => s.updateSandbox);
  const resetPlant = useGjsStore((s) => s.resetPlant);
  const setActiveScreen = useGjsStore((s) => s.setActiveScreen);
  const dataSource = useGjsStore((s) => s.dataSource);
  const setDataSource = useGjsStore((s) => s.setDataSource);
  const plcStatus = useGjsStore((s) => s.plcStatus);

  const user = useAuthStore((s) => s.user);
  const openLoginModal = useAuthStore((s) => s.openLoginModal);
  const logout = useAuthStore((s) => s.logout);

  const [realNow, setRealNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setRealNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const { date: realDate, time: realTime } = formatRealClock(realNow);

  const onlineAlarms = alarms.filter((a) => a.active || !a.acknowledged);
  const activeAlarms = alarms.filter((a) => a.active);
  const unackCount = alarms.filter((a) => !a.acknowledged).length;
  const latestAlarm = onlineAlarms[0];

  const hrs = Math.floor(simTimeSec / 3600);
  const mins = Math.floor((simTimeSec % 3600) / 60);
  const secs = Math.floor(simTimeSec % 60);
  const simClock = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <header className="min-h-11 md:min-h-14 [@media(max-height:540px)]:min-h-10 [@media(max-height:540px)]:py-1 bg-[#0d1829] border-b border-[#223552] px-2 md:px-3 py-1 flex flex-nowrap md:flex-wrap [@media(max-height:540px)]:flex-nowrap overflow-x-auto items-center justify-between gap-1.5 md:gap-2 shrink-0 select-none">
      {/* Left: Real Fuji CAC Logo + GJS2501 Badge + WinCC Top Tabs */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-2 bg-white/95 rounded px-2 py-1 border border-slate-400">
          <img src="/scada/fecac.png" alt="Fuji CAC" className="h-4 object-contain" />
          <span className="h-4 w-px bg-slate-300" />
          <span className="text-[11px] font-mono font-black text-slate-900 tracking-tight">GJS2501</span>
        </div>

        <div className="hidden lg:flex items-center gap-1.5 text-[11px] font-mono">
          <button
            onClick={() => setActiveScreen('gjs_overview_1f')}
            className={`px-2.5 py-1 rounded border cursor-pointer transition ${
              activeScreen === 'gjs_overview_1f'
                ? 'bg-cyan-400 border-white text-slate-950 font-black shadow-[0_0_14px_rgba(34,211,238,0.85)] ring-2 ring-cyan-200/80'
                : 'bg-[#1a2c47] border-slate-500 text-slate-200 font-bold hover:bg-[#2a4269] hover:text-white'
            }`}
          >
            OVERVIEW 1F
          </button>
          <button
            onClick={() => setActiveScreen('gjs_pcw')}
            className={`px-2.5 py-1 rounded border cursor-pointer transition ${
              activeScreen !== 'gjs_overview_1f' && activeScreen !== 'gjs_3d_twin'
                ? 'bg-emerald-400 border-white text-slate-950 font-black shadow-[0_0_14px_rgba(52,211,153,0.85)] ring-2 ring-emerald-200/80'
                : 'bg-[#122038] border-[#2c4469] text-slate-300 font-semibold hover:text-white hover:border-cyan-400'
            }`}
          >
            FLOOR 1 · PCW &amp; EXH
          </button>
          <button
            onClick={() => setActiveScreen('gjs_3d_twin')}
            className={`px-2.5 py-1 rounded border cursor-pointer transition inline-flex items-center gap-1 ${
              activeScreen === 'gjs_3d_twin'
                ? 'bg-fuchsia-400 border-white text-slate-950 font-black shadow-[0_0_14px_rgba(232,121,249,0.85)] ring-2 ring-fuchsia-200/80'
                : 'bg-[#211b47] border-fuchsia-400/70 text-fuchsia-200 font-bold hover:bg-[#31266b] hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            3D TWIN
          </button>
        </div>
      </div>

      {/* Center: Authentic COHR2401 WinCC Alarm Ticker (#ff0000 Came In, #00ce00 Went Out Unack, #249cff ACK) */}
      <button
        onClick={() => setActiveScreen('gjs_alarms_online')}
        style={
          latestAlarm
            ? latestAlarm.state === 'CAME_IN'
              ? { backgroundColor: '#ff0000', color: '#ffffff', borderColor: '#7f1d1d' }
              : latestAlarm.state === 'WENT_OUT'
              ? { backgroundColor: '#00ce00', color: '#ffffff', borderColor: '#14532d' }
              : { backgroundColor: '#249cff', color: '#ffffff', borderColor: '#1e3a8a' }
            : undefined
        }
        className={`flex-1 min-w-[180px] max-w-md h-8 px-2.5 rounded border flex items-center justify-between text-[11px] font-mono font-bold transition cursor-pointer ${
          latestAlarm ? '' : 'bg-[#0a1322] border-[#1f314d] text-emerald-400'
        }`}
      >
        <span className="flex items-center gap-1.5 truncate">
          <AlertTriangle className={`w-3.5 h-3.5 shrink-0 ${latestAlarm ? 'text-white' : 'text-emerald-400'}`} />
          <span className="truncate">
            {latestAlarm
              ? `#${latestAlarm.number} [${latestAlarm.severity}] ${latestAlarm.tag}: ${latestAlarm.message}`
              : 'GJS2501 FLOOR 1 (PCW + EXH) — PLANT NORMAL'}
          </span>
        </span>
        <span className="ml-2 shrink-0 px-1.5 py-0.5 rounded bg-black/30 text-[10px]">
          {activeAlarms.length} ACT / {unackCount} UNACK
        </span>
      </button>

      {/* Right: SIM|PLC Toggle, Live Clock, Time Scale, Pause, Reset, Sandbox, Login */}
      <div className="flex flex-wrap items-center gap-1.5">
        <div
          title={
            plcStatus.plcConnected
              ? `S7-1217C OPC UA Connected (${plcStatus.endpoint} · ${plcStatus.latencyMs} ms)`
              : `Gateway: ${plcStatus.gatewayOnline ? 'Online' : 'Offline'} | ${plcStatus.lastError ?? 'Waiting for S7-1217C'}`
          }
          className="flex items-center rounded border border-[#2c4a75] bg-[#07111e] overflow-hidden text-[10.5px] font-mono"
        >
          <button
            onClick={() => setDataSource('SIMULATION')}
            className={`px-2 py-1 cursor-pointer transition ${
              dataSource === 'SIMULATION' ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            SIM
          </button>
          <button
            onClick={() => setDataSource('PLC_LIVE')}
            className={`flex items-center gap-1 px-2 py-1 cursor-pointer transition ${
              dataSource === 'PLC_LIVE'
                ? plcStatus.plcConnected
                  ? 'bg-emerald-600 text-white font-black'
                  : 'bg-amber-600 text-white font-black'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Cpu className="w-3 h-3 shrink-0" />
            <span>S7-1217C</span>
            <span className={`w-1.5 h-1.5 rounded-full ${plcStatus.plcConnected ? 'bg-lime-300 animate-pulse' : 'bg-rose-400'}`} />
          </button>
        </div>

        <div className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded bg-[#07111e] border border-cyan-500/60 font-mono text-cyan-200 shadow-inner">
          <Clock className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <div className="flex items-center gap-1.5 text-[11px] leading-none">
            <span className="hidden xl:inline text-slate-300 font-semibold">{realDate}</span>
            <span className="text-cyan-300 font-black tracking-wider">{realTime}</span>
          </div>
        </div>

        <div className="hidden 2xl:block text-[10.5px] font-mono text-slate-400 bg-[#08101c] border border-[#223552] rounded px-2 py-1">
          SIM {simClock}
        </div>

        <div className="hidden sm:flex items-center rounded border border-[#223552] bg-[#08101c] overflow-hidden text-[11px] font-mono">
          {([1, 5, 10] as const).map((scale) => (
            <button
              key={scale}
              onClick={() => updateSandbox({ timeScale: scale })}
              className={`px-1.5 py-1 cursor-pointer transition ${
                sandbox.timeScale === scale ? 'bg-cyan-600 text-white font-bold' : 'text-slate-400 hover:text-white'
              }`}
            >
              {scale}x
            </button>
          ))}
        </div>

        <button
          onClick={() => updateSandbox({ paused: !sandbox.paused })}
          title={sandbox.paused ? 'Resume Simulation' : 'Pause Simulation'}
          className="p-1.5 rounded border border-[#223552] bg-[#112038] hover:bg-[#1a3052] text-slate-200 cursor-pointer"
        >
          {sandbox.paused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-amber-400" />}
        </button>

        <button
          onClick={resetPlant}
          title="Reset GJS2501 to Nominal State"
          className="p-1.5 rounded border border-[#223552] bg-[#112038] hover:bg-[#1a3052] text-slate-300 hover:text-white cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => setSandboxOpen(!sandboxOpen)}
          className={`flex items-center gap-1 px-2 py-1.5 rounded text-[11px] font-semibold border transition cursor-pointer ${
            sandboxOpen
              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
              : 'bg-[#13243f] border-[#29436b] text-cyan-200 hover:bg-[#1b3358]'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Sandbox</span>
        </button>

        <div className="hidden md:flex items-center gap-1 font-mono text-[11px]">
          <div className="flex items-center gap-1 px-2 py-1 rounded bg-[#102036] border border-[#2c4a75] text-slate-100">
            {user.role === 'Administrator' ? (
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            ) : (
              <User className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            )}
            <span className="font-bold">{user.displayName}</span>
          </div>
          <button
            onClick={openLoginModal}
            className="flex items-center gap-1 px-2 py-1 rounded bg-emerald-700 hover:bg-emerald-600 border border-emerald-500 text-white font-bold cursor-pointer"
          >
            <LogIn className="w-3 h-3" />
            LOGIN
          </button>
          <button
            onClick={logout}
            title="Switch to Viewer"
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-300 cursor-pointer"
          >
            <LogOut className="w-3 h-3" />
          </button>
        </div>
      </div>
    </header>
  );
};
