import React from 'react';
import {
  Activity,
  Bell,
  Box,
  Cpu,
  Droplets,
  LayoutDashboard,
  Pause,
  Play,
  Radio,
  Wind,
} from 'lucide-react';
import { useGjsStore } from '../../store/gjsStore';
import type { ScreenId } from '../../types/scada';

const NAV_ITEMS: { id: ScreenId; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Tổng quan (Overview)', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'pcw', label: 'Hệ PCW (P&ID)', shortLabel: 'PCW', icon: Droplets },
  { id: 'gex', label: 'Hệ EXH / GEX (P&ID)', shortLabel: 'EXH', icon: Wind },
  { id: 'plant3d', label: 'Mô hình 3D Tầng 1', shortLabel: '3D', icon: Box },
  { id: 'trends', label: 'Biểu đồ (Trends)', shortLabel: 'Trends', icon: Activity },
  { id: 'alarms', label: 'Cảnh báo & Nhật ký', shortLabel: 'Alarms', icon: Bell },
  { id: 'iodiag', label: 'PLC IO & Chẩn đoán', shortLabel: 'PLC IO', icon: Cpu },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const screen = useGjsStore((s) => s.screen);
  const setScreen = useGjsStore((s) => s.setScreen);
  const sourceMode = useGjsStore((s) => s.sourceMode);
  const setSourceMode = useGjsStore((s) => s.setSourceMode);
  const simPaused = useGjsStore((s) => s.simPaused);
  const togglePause = useGjsStore((s) => s.togglePause);
  const simSpeed = useGjsStore((s) => s.simSpeed);
  const setSimSpeed = useGjsStore((s) => s.setSimSpeed);
  const alarms = useGjsStore((s) => s.alarms);
  const plcHealth = useGjsStore((s) => s.plcHealth);
  const currentUser = useGjsStore((s) => s.currentUser);

  const activeAlarmCount = alarms.filter(
    (a) => a.state === 'CAME_IN' || a.state === 'CAME_IN_ACK',
  ).length;
  const unackCount = alarms.filter(
    (a) => a.state === 'CAME_IN' || a.state === 'WENT_OUT',
  ).length;

  return (
    <div className="flex h-full w-full flex-col bg-[#0b1220] text-slate-100 overflow-hidden">
      {/* Top Header Bar (Desktop + Mobile responsive) */}
      <header className="z-30 flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/95 px-3 py-2 backdrop-blur md:px-5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 font-bold text-white shadow-lg shadow-cyan-500/20 text-sm">
            GJS
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-bold tracking-tight text-white md:text-base">
                GJS2501 Web SCADA
              </h1>
              <span className="hidden rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-cyan-300 sm:inline-block">
                S7-1217C · Floor 1
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-400">
              PCW (Indoor) &amp; EXH/GEX (Ceiling) · Digital Twin
            </p>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 md:gap-2.5">
          {/* SIM / PLC_LIVE toggle */}
          <button
            type="button"
            onClick={() => setSourceMode(sourceMode === 'SIM' ? 'PLC_LIVE' : 'SIM')}
            className={`flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              sourceMode === 'PLC_LIVE'
                ? plcHealth.connected
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
            }`}
            title="Chuyển đổi giữa chế độ Mô phỏng (SIM) và PLC thực qua OPC UA (PLC_LIVE)"
          >
            <Radio className={`h-3.5 w-3.5 ${sourceMode === 'PLC_LIVE' && plcHealth.connected ? 'animate-pulse' : ''}`} />
            <span>{sourceMode === 'SIM' ? 'SIM' : 'PLC'}</span>
          </button>

          {/* Sim Play/Pause & Speed (SIM mode only) */}
          {sourceMode === 'SIM' && (
            <div className="hidden items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 p-0.5 sm:flex">
              <button
                type="button"
                onClick={togglePause}
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-300 hover:bg-slate-800 hover:text-white"
                title={simPaused ? 'Tiếp tục mô phỏng' : 'Tạm dừng mô phỏng'}
              >
                {simPaused ? <Play className="h-3.5 w-3.5 text-emerald-400" /> : <Pause className="h-3.5 w-3.5" />}
              </button>
              {[1, 2, 5].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setSimSpeed(sp)}
                  className={`h-8 rounded-md px-2 text-xs font-mono font-semibold transition ${
                    simSpeed === sp
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>
          )}

          {/* Alarm Bell Pill */}
          <button
            type="button"
            onClick={() => setScreen('alarms')}
            className={`relative flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              activeAlarmCount > 0
                ? 'border-rose-500/60 bg-rose-500/20 text-rose-200 animate-pulse'
                : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Bell className="h-3.5 w-3.5" />
            <span className="font-mono tabular-nums">{activeAlarmCount}</span>
            {unackCount > 0 && (
              <span className="hidden rounded-full bg-rose-600 px-1.5 text-[10px] text-white md:inline">
                {unackCount} Unack
              </span>
            )}
          </button>

          {/* Operator Pill (Desktop) */}
          <div className="hidden items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs lg:flex">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span className="font-medium text-slate-200">{currentUser.username}</span>
            <span className="text-[10px] text-slate-400">({currentUser.role})</span>
          </div>
        </div>
      </header>

      {/* Main Content Area: Left Sidebar (Desktop) + Scrollable Viewport */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Desktop Sidebar */}
        <aside className="hidden w-56 shrink-0 flex-col border-r border-slate-800 bg-slate-950/70 p-3 md:flex">
          <nav className="flex flex-1 flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = screen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScreen(item.id)}
                  className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${
                    active
                      ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 shadow-sm'
                      : 'text-slate-400 border border-transparent hover:bg-slate-900 hover:text-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'alarms' && activeAlarmCount > 0 && (
                    <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {activeAlarmCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* PLC Info Footer Card */}
          <div className="mt-3 rounded-xl border border-slate-800 bg-slate-900/80 p-3 text-[11px] text-slate-400">
            <div className="font-semibold text-slate-200">PLC-GJS2501 (Floor 1)</div>
            <div className="mt-1 font-mono text-[10px] text-cyan-400">CPU 1217C DC/DC/DC</div>
            <div className="mt-0.5">36 Active IO · 3 PID Loops</div>
            <div className="mt-1.5 flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  sourceMode === 'SIM'
                    ? 'bg-cyan-400'
                    : plcHealth.connected
                      ? 'bg-emerald-400'
                      : 'bg-amber-400'
                }`}
              />
              <span className="truncate">
                {sourceMode === 'SIM'
                  ? 'Browser Physics Engine'
                  : plcHealth.connected
                    ? `OPC UA ${plcHealth.latencyMs}ms`
                    : 'OPC UA Standby'}
              </span>
            </div>
          </div>
        </aside>

        {/* Main Screen Container */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 pb-24 md:p-5 md:pb-5">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="safe-pb fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-slate-800 bg-slate-950/95 px-1 pt-1.5 backdrop-blur md:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = screen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setScreen(item.id)}
              className={`relative flex min-h-[48px] min-w-[44px] flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[10px] font-medium transition ${
                active ? 'text-cyan-400' : 'text-slate-400 active:text-slate-200'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'scale-110 text-cyan-400' : ''}`} />
              <span className="truncate">{item.shortLabel}</span>
              {item.id === 'alarms' && activeAlarmCount > 0 && (
                <span className="absolute right-1.5 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white">
                  {activeAlarmCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
