import React from 'react';
import type { GjsScreenId } from '../../types/scada.ts';
import { useGjsStore } from '../../store/gjsStore.ts';
import { useViewportMode } from '../../hooks/useViewportMode.ts';

interface NavGroup {
  title: string;
  theme: 'pink' | 'green' | 'blue' | 'slate';
  items: { id: GjsScreenId; label: string; shortLabel: string; scada: string; matchIds?: GjsScreenId[] }[];
}

const GJS_NAV_GROUPS: NavGroup[] = [
  {
    title: 'Overview',
    theme: 'pink',
    items: [
      { id: 'gjs_overview_1f', label: '1F', shortLabel: '1F', scada: 'Scr_GJS_1F_Overview (Floor 1 Architectural)' },
    ],
  },
  {
    title: 'Process',
    theme: 'green',
    items: [
      { id: 'gjs_pcw', label: 'PCW', shortLabel: 'PCW', scada: 'Scr_GJS_PCW (Floor 1 Indoor PCW Skid)' },
      { id: 'gjs_exh', label: 'EXH', shortLabel: 'EXH', scada: 'Scr_GJS_EXH (Ceiling Exhaust FA-11002A)' },
    ],
  },
  {
    title: '3D & OTS',
    theme: 'blue',
    items: [
      { id: 'gjs_3d_twin', label: '3D & SOP', shortLabel: '3D/SOP', scada: '3D Floor-1 PCW/EXH + Interactive SOP & Timed Challenges' },
    ],
  },
  {
    title: 'Monitoring',
    theme: 'slate',
    items: [
      {
        id: 'gjs_trend_online',
        label: 'TREND',
        shortLabel: 'TREND',
        scada: 'Scr_OnlineTrend / Scr_HistoricalTrend',
        matchIds: ['gjs_trend_online', 'gjs_trend_history'],
      },
      {
        id: 'gjs_alarms_online',
        label: 'ALARM',
        shortLabel: 'ALARM',
        scada: 'Scr_OnlineAlarm / Scr_AlarmSummary',
        matchIds: ['gjs_alarms_online', 'gjs_alarms_history'],
      },
      { id: 'gjs_io_diag', label: 'PLC IO', shortLabel: 'IO', scada: 'S7-1217C 4-Slot Rack & OPC UA Diagnostics' },
    ],
  },
];

const THEME_CLASS: Record<NavGroup['theme'], { idle: string; active: string }> = {
  pink: {
    idle: 'bg-gradient-to-b from-rose-200 to-rose-400 border-rose-700 text-slate-950 hover:brightness-105',
    active: 'bg-gradient-to-b from-pink-300 to-rose-500 border-white text-white ring-2 ring-rose-200 shadow-lg',
  },
  blue: {
    idle: 'bg-gradient-to-b from-sky-500/80 to-blue-700/90 border-blue-900 text-white hover:brightness-110',
    active: 'bg-gradient-to-b from-cyan-400 to-blue-600 border-white text-white ring-2 ring-cyan-300 shadow-lg',
  },
  green: {
    idle: 'bg-gradient-to-b from-lime-400/85 to-emerald-600/90 border-emerald-900 text-slate-950 hover:brightness-110',
    active: 'bg-gradient-to-b from-lime-300 to-emerald-500 border-white text-slate-950 ring-2 ring-lime-200 shadow-lg',
  },
  slate: {
    idle: 'bg-gradient-to-b from-slate-600 to-slate-700 border-slate-800 text-slate-100 hover:brightness-110',
    active: 'bg-gradient-to-b from-slate-400 to-slate-600 border-white text-white ring-2 ring-cyan-300 shadow-lg',
  },
};

export const ScadaNavSidebar: React.FC = () => {
  const activeScreen = useGjsStore((s) => s.activeScreen);
  const setActiveScreen = useGjsStore((s) => s.setActiveScreen);
  const onlineAlarmCount = useGjsStore(
    (s) => s.plant.alarms.filter((a) => a.active || !a.acknowledged).length
  );
  const { isLandscapePhone, isPortraitPhone } = useViewportMode();

  const flatItems = GJS_NAV_GROUPS.flatMap((g) => g.items.map((it) => ({ ...it, theme: g.theme })));

  // 1. Portrait Smartphone (< 768px upright): Sticky Bottom WinCC Touch Bar
  if (isPortraitPhone) {
    return (
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-[#9aa2ae] border-t-2 border-[#475569] px-1.5 py-1.5 flex items-center gap-1 overflow-x-auto select-none">
        {flatItems.map((item) => {
          const isActive = item.matchIds ? item.matchIds.includes(activeScreen) : activeScreen === item.id;
          const style = isActive ? THEME_CLASS[item.theme].active : THEME_CLASS[item.theme].idle;
          return (
            <button
              key={`mob-${item.id}`}
              onClick={() => setActiveScreen(item.id)}
              className={`min-h-[40px] flex-1 min-w-[54px] px-1.5 py-1 rounded border text-center font-bold text-[10px] tracking-tight transition cursor-pointer relative shrink-0 ${style}`}
            >
              {item.shortLabel}
              {item.id === 'gjs_alarms_online' && onlineAlarmCount > 0 && (
                <span className="absolute -top-1 -right-0.5 px-1 text-[8.5px] font-mono rounded-full bg-[#ff0000] text-white border border-white animate-alarm-flash">
                  {onlineAlarmCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    );
  }

  // 2. Landscape Smartphone (rotated horizontal, height <= 540px): Slim 68px Left Rail (preserves 100% vertical screen height!)
  if (isLandscapePhone) {
    return (
      <aside className="w-[68px] bg-[#9aa2ae] border-r-2 border-[#475569] flex flex-col shrink-0 select-none overflow-y-auto px-1 py-1.5 gap-1">
        {flatItems.map((item) => {
          const isActive = item.matchIds ? item.matchIds.includes(activeScreen) : activeScreen === item.id;
          const style = isActive ? THEME_CLASS[item.theme].active : THEME_CLASS[item.theme].idle;
          return (
            <button
              key={`land-${item.id}`}
              onClick={() => setActiveScreen(item.id)}
              title={item.scada}
              className={`w-full py-1.5 px-1 rounded border text-center font-bold text-[9.5px] leading-tight transition cursor-pointer relative shrink-0 ${style}`}
            >
              {item.shortLabel}
              {item.id === 'gjs_alarms_online' && onlineAlarmCount > 0 && (
                <span className="absolute -top-1 -right-0.5 px-1 text-[8px] font-mono rounded-full bg-[#ff0000] text-white border border-white animate-alarm-flash">
                  {onlineAlarmCount}
                </span>
              )}
            </button>
          );
        })}
      </aside>
    );
  }

  // 3. Desktop & Tablet (>= 768px & height > 540px): Full Authentic COHR2401 Metallic WinCC Sidebar
  return (
    <aside className="flex w-40 bg-[#9aa2ae] border-r-2 border-[#475569] flex-col shrink-0 select-none">
      <div className="flex-1 overflow-y-auto px-2 py-2.5 space-y-3">
        {GJS_NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-900 text-center">
              {group.title}
            </div>
            {group.items.map((item) => {
              const isActive = item.matchIds
                ? item.matchIds.includes(activeScreen)
                : activeScreen === item.id;
              const style = isActive ? THEME_CLASS[group.theme].active : THEME_CLASS[group.theme].idle;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveScreen(item.id)}
                  title={item.scada}
                  className={`w-full py-1.5 px-2 rounded border text-center font-bold text-xs tracking-wide transition cursor-pointer relative ${style}`}
                >
                  {item.label}
                  {item.id === 'gjs_alarms_online' && onlineAlarmCount > 0 && (
                    <span className="absolute -top-1.5 -right-1 px-1.5 py-0.2 text-[9.5px] font-mono rounded-full bg-[#ff0000] text-white border border-white animate-alarm-flash">
                      {onlineAlarmCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="p-2 border-t border-slate-600/60 bg-slate-800/90 text-[9.5px] font-mono text-slate-300 space-y-0.5">
        <div className="font-bold text-cyan-300">CPU 1217C · FW4.6</div>
        <div>OPC UA :4840</div>
        <div className="text-slate-400">COHR2401 Std</div>
      </div>
    </aside>
  );
};
