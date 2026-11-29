import React, { useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { useAuthStore } from '../../store/authStore.ts';

export const LoginDialog: React.FC = () => {
  const open = useAuthStore((s) => s.loginModalOpen);
  const closeLoginModal = useAuthStore((s) => s.closeLoginModal);
  const login = useAuthStore((s) => s.login);

  const [username, setUsername] = useState('Fujicac');
  const [password, setPassword] = useState('123');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = login(username, password);
    if (!res.ok) setError(res.error ?? 'Login failed');
    else setError(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-[#dfe4ec] text-slate-900 border-2 border-[#475569] rounded-md shadow-2xl overflow-hidden font-mono">
        <div className="h-9 px-3 bg-gradient-to-r from-[#1d4ed8] via-[#2563eb] to-[#1e40af] border-b-2 border-[#1e3a8a] flex items-center justify-between text-white">
          <span className="flex items-center gap-1.5 text-xs font-bold">
            <ShieldCheck className="w-4 h-4" /> WinCC User Administration — GJS2501
          </span>
          <button onClick={closeLoginModal} className="w-6 h-5 flex items-center justify-center rounded bg-red-600 hover:bg-red-500 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <form onSubmit={onSubmit} className="p-4 space-y-3 text-xs">
          <div>
            <label className="block text-[10px] font-bold text-slate-700 mb-1">Username</label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-400 rounded font-bold text-slate-900"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-slate-700 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-400 rounded font-bold text-slate-900"
            />
          </div>
          {error && <div className="text-[11px] text-red-700 bg-red-100 border border-red-400 rounded px-2 py-1">{error}</div>}
          <div className="text-[10px] text-slate-600 bg-white/80 border border-slate-300 rounded p-2">
            Demo Accounts: <b>Fujicac / 123</b> (Admin) · <b>Operator / 123</b> · <b>Viewer / 123</b>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={closeLoginModal} className="px-3 py-1.5 rounded bg-slate-300 hover:bg-slate-400 text-slate-900 font-bold cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold border border-emerald-800 cursor-pointer">
              LOGIN
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
