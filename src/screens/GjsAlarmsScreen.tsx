import React, { useMemo, useState } from 'react';
import { Bell, Check, CheckCheck, Download, FileText, History, Radio, ShieldAlert } from 'lucide-react';
import { useGjsStore } from '../store/gjsStore.ts';
import type { AlarmRecord, WinccAlarmState } from '../types/scada.ts';

const WINCC_ROW_STYLE: Record<WinccAlarmState, { bg: string; color: string; statusCode: string; statusLabel: string }> = {
  CAME_IN: { bg: '#ff0000', color: '#ffffff', statusCode: '+', statusLabel: 'Came In (Unack)' },
  WENT_OUT: { bg: '#00ce00', color: '#ffffff', statusCode: '-', statusLabel: 'Went Out (Unack)' },
  CAME_IN_ACK: { bg: '#249cff', color: '#ffffff', statusCode: '+*', statusLabel: 'Came In (ACK)' },
  WENT_OUT_ACK: { bg: '#ffffff', color: '#0f172a', statusCode: '-*', statusLabel: 'Went Out (ACK)' },
};

function exportAlarmsCsv(rows: AlarmRecord[]): void {
  const header = ['Number', 'Date', 'CameIn', 'WentOut', 'AckTime', 'State', 'Class', 'Severity', 'Tag', 'Subsystem', 'Message'];
  const esc = (v: string | number | null) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const lines = [
    header.join(','),
    ...rows.map((r) =>
      [r.number, r.cameInDate, r.cameInTime, r.wentOutTime ?? '', r.ackTime ?? '', WINCC_ROW_STYLE[r.state].statusLabel, r.alarmClass, r.severity, r.tag, r.subsystem, r.message]
        .map(esc)
        .join(',')
    ),
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `GJS2501_Alarms_${new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-')}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const GjsAlarmsScreen: React.FC<{ mode: 'online' | 'history' }> = ({ mode }) => {
  const alarms = useGjsStore((s) => s.plant.alarms);
  const auditLog = useGjsStore((s) => s.plant.auditLog);
  const acknowledgeAlarm = useGjsStore((s) => s.acknowledgeAlarm);
  const acknowledgeAllAlarms = useGjsStore((s) => s.acknowledgeAllAlarms);
  const clearAllFaults = useGjsStore((s) => s.clearAllFaults);
  const setActiveScreen = useGjsStore((s) => s.setActiveScreen);

  const [subTab, setSubTab] = useState<'alarms' | 'audit'>('alarms');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const scoped = useMemo(() => {
    const base = mode === 'online' ? alarms.filter((a) => a.active || !a.acknowledged) : alarms;
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (a) => a.tag.toLowerCase().includes(q) || a.message.toLowerCase().includes(q) || String(a.number).includes(q)
    );
  }, [alarms, mode, search]);

  return (
    <div className="p-2.5 md:p-3 space-y-2.5 pb-20 md:pb-4 font-mono text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-sm font-bold text-white flex items-center gap-2">
            {mode === 'online' ? <Bell className="w-4 h-4 text-red-400" /> : <History className="w-4 h-4 text-cyan-400" />}
            GJS2501 WinCC Alarm Control — {mode === 'online' ? 'Online Alarm (`Scr_OnlineAlarm`)' : 'Alarm History & Audit (`Scr_AlarmSummary`)'}
          </h1>
          <div className="flex flex-wrap gap-3 text-[10.5px] mt-1">
            <span className="px-1.5 py-0.5 rounded font-bold text-white bg-[#ff0000]">Came In (Unack)</span>
            <span className="px-1.5 py-0.5 rounded font-bold text-white bg-[#00ce00]">Went Out (Unack)</span>
            <span className="px-1.5 py-0.5 rounded font-bold text-white bg-[#249cff]">Came In (ACK)</span>
            <span className="px-1.5 py-0.5 rounded font-bold text-slate-900 bg-white border border-slate-400">Went Out (ACK)</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setActiveScreen(mode === 'online' ? 'gjs_alarms_history' : 'gjs_alarms_online')}
            className="px-2.5 py-1.5 rounded bg-blue-700 hover:bg-blue-600 text-white font-bold flex items-center gap-1 cursor-pointer"
          >
            {mode === 'online' ? <History className="w-3.5 h-3.5" /> : <Radio className="w-3.5 h-3.5" />}
            {mode === 'online' ? 'History Archive' : 'Online Alarm'}
          </button>
          {mode === 'history' && (
            <button
              onClick={() => setSubTab(subTab === 'alarms' ? 'audit' : 'alarms')}
              className="px-2.5 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              {subTab === 'alarms' ? `Audit Trail (${auditLog.length})` : 'Alarms'}
            </button>
          )}
          <button
            disabled={!selectedId}
            onClick={() => selectedId && acknowledgeAlarm(selectedId)}
            className="px-2.5 py-1.5 rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white font-bold flex items-center gap-1 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" /> ACK
          </button>
          <button
            onClick={acknowledgeAllAlarms}
            className="px-2.5 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" /> ACK ALL
          </button>
          <button
            onClick={clearAllFaults}
            className="px-2.5 py-1.5 rounded bg-rose-700 hover:bg-rose-600 text-white font-bold flex items-center gap-1 cursor-pointer"
          >
            <ShieldAlert className="w-3.5 h-3.5" /> Clear Faults
          </button>
          <button
            onClick={() => exportAlarmsCsv(scoped)}
            className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-cyan-200 font-bold flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>
      </div>

      {subTab === 'audit' && mode === 'history' ? (
        <div className="bg-[#0f1a2d] border border-[#223552] rounded overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#162540] text-slate-300 border-b border-[#223552]">
                <th className="p-2">Time</th>
                <th className="p-2">Operator</th>
                <th className="p-2">Tag</th>
                <th className="p-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {auditLog.length === 0 ? (
                <tr><td colSpan={4} className="p-6 text-center text-slate-400">No operator actions recorded yet.</td></tr>
              ) : (
                auditLog.map((e) => (
                  <tr key={e.id} className="border-b border-[#1d2e4c] text-slate-200">
                    <td className="p-2 text-cyan-300">{e.time}</td>
                    <td className="p-2 font-bold">{e.user}</td>
                    <td className="p-2 text-amber-300">{e.tag}</td>
                    <td className="p-2">{e.action}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter alarms by tag, number, or message..."
            className="w-full sm:w-80 px-2.5 py-1.5 rounded bg-[#0c1627] border border-[#263d61] text-slate-100 text-xs"
          />

          <div className="bg-[#e2e7ef] border-2 border-[#475569] rounded overflow-x-auto shadow-inner">
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead>
                <tr className="bg-[#cbd5e1] text-slate-900 border-b-2 border-[#475569] text-[11px]">
                  <th className="p-2">#</th>
                  <th className="p-2">Date</th>
                  <th className="p-2">Came In</th>
                  <th className="p-2">Went Out</th>
                  <th className="p-2">ACK</th>
                  <th className="p-2">State</th>
                  <th className="p-2">Sev</th>
                  <th className="p-2">Tag</th>
                  <th className="p-2">Message</th>
                </tr>
              </thead>
              <tbody>
                {scoped.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-8 text-center text-slate-600 font-bold">
                      {mode === 'online'
                        ? 'No active or unacknowledged alarms — GJS2501 Floor 1 Plant Normal.'
                        : 'No historical alarms logged in this session. Use Sandbox to test alarm transitions.'}
                    </td>
                  </tr>
                ) : (
                  scoped.map((a) => {
                    const st = WINCC_ROW_STYLE[a.state];
                    const sel = selectedId === a.id;
                    return (
                      <tr
                        key={a.id}
                        onClick={() => setSelectedId(a.id)}
                        style={{ backgroundColor: st.bg, color: st.color }}
                        className={`border-b border-slate-500/40 cursor-pointer font-bold ${sel ? 'ring-2 ring-inset ring-yellow-300' : ''}`}
                      >
                        <td className="p-2">{a.number}</td>
                        <td className="p-2">{a.cameInDate}</td>
                        <td className="p-2">{a.cameInTime}</td>
                        <td className="p-2">{a.wentOutTime ?? '--'}</td>
                        <td className="p-2">{a.ackTime ?? '--'}</td>
                        <td className="p-2">{st.statusCode} {st.statusLabel}</td>
                        <td className="p-2">{a.severity}</td>
                        <td className="p-2">{a.tag}</td>
                        <td className="p-2">{a.message}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
