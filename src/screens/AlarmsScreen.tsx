import React, { useState } from 'react';
import { CheckCheck, CheckCircle2, ClipboardList, ShieldAlert } from 'lucide-react';
import { useGjsStore } from '../store/gjsStore';

export const AlarmsScreen: React.FC = () => {
  const [tab, setTab] = useState<'alarms' | 'audit'>('alarms');
  const alarms = useGjsStore((s) => s.alarms);
  const auditLog = useGjsStore((s) => s.auditLog);
  const ackAlarm = useGjsStore((s) => s.ackAlarm);
  const ackAllAlarms = useGjsStore((s) => s.ackAllAlarms);

  const stateBadge = (state: string) => {
    switch (state) {
      case 'CAME_IN':
        return 'bg-rose-600 text-white animate-pulse';
      case 'CAME_IN_ACK':
        return 'bg-rose-500/20 text-rose-300 border border-rose-500/40';
      case 'WENT_OUT':
        return 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
      default:
        return 'bg-slate-800 text-slate-400';
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('alarms')}
            className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold ${
              tab === 'alarms' ? 'bg-cyan-600 text-white' : 'bg-slate-900 text-slate-400 border border-slate-800'
            }`}
          >
            <ShieldAlert className="h-4 w-4" /> Cảnh báo ({alarms.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold ${
              tab === 'audit' ? 'bg-cyan-600 text-white' : 'bg-slate-900 text-slate-400 border border-slate-800'
            }`}
          >
            <ClipboardList className="h-4 w-4" /> Nhật ký Vận hành ({auditLog.length})
          </button>
        </div>

        {tab === 'alarms' && alarms.length > 0 && (
          <button
            type="button"
            onClick={ackAllAlarms}
            className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25"
          >
            <CheckCheck className="h-4 w-4" /> ACK Tất cả
          </button>
        )}
      </div>

      {tab === 'alarms' ? (
        alarms.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/70 py-14 text-center">
            <CheckCircle2 className="h-10 w-10 text-emerald-400" />
            <div className="mt-2 text-sm font-bold text-white">Không có cảnh báo nào</div>
            <p className="mt-1 text-xs text-slate-400">
              Hệ thống PCW và EXH đang vận hành ổn định trong ngưỡng an toàn.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {alarms.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 p-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${stateBadge(a.state)}`}>
                      {a.state}
                    </span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                      {a.system} · {a.severity}
                    </span>
                    <span className="font-mono text-xs font-bold text-white">{a.tag}</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-300">{a.message}</div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                    In: {new Date(a.cameInAt).toLocaleTimeString()}
                    {a.wentOutAt ? ` · Out: ${new Date(a.wentOutAt).toLocaleTimeString()}` : ''}
                    {a.ackBy ? ` · Ack: ${a.ackBy}` : ''}
                  </div>
                </div>
                {(a.state === 'CAME_IN' || a.state === 'WENT_OUT') && (
                  <button
                    type="button"
                    onClick={() => ackAlarm(a.id)}
                    className="min-h-[38px] rounded-lg bg-amber-600 px-3 text-xs font-bold text-white hover:bg-amber-500"
                  >
                    ACK
                  </button>
                )}
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/90">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-slate-950/70 text-[11px] uppercase text-slate-400">
              <tr>
                <th className="px-3 py-2.5">Thời gian</th>
                <th className="px-3 py-2.5">Người dùng</th>
                <th className="px-3 py-2.5">Tag</th>
                <th className="px-3 py-2.5">Thao tác</th>
                <th className="px-3 py-2.5">Giá trị</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 font-mono">
              {auditLog.map((e) => (
                <tr key={e.id} className="hover:bg-slate-800/40">
                  <td className="px-3 py-2 text-slate-400">{new Date(e.ts).toLocaleTimeString()}</td>
                  <td className="px-3 py-2 font-sans text-slate-200">{e.user}</td>
                  <td className="px-3 py-2 font-bold text-cyan-300">{e.tag}</td>
                  <td className="px-3 py-2 text-slate-300">{e.action}</td>
                  <td className="px-3 py-2 text-emerald-300">{e.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
