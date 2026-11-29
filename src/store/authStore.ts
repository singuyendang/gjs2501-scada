import { create } from 'zustand';

export type UserRole = 'Administrator' | 'Operator' | 'Viewer';

export interface ScadaUser {
  username: string;
  displayName: string;
  role: UserRole;
}

interface AuthStore {
  user: ScadaUser;
  loginModalOpen: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  login: (username: string, password: string) => { ok: boolean; error?: string };
  logout: () => void;
}

const ACCOUNTS: Record<string, { password: string; user: ScadaUser }> = {
  fujicac: {
    password: '123',
    user: { username: 'Fujicac', displayName: 'Fujicac', role: 'Administrator' },
  },
  operator: {
    password: '123',
    user: { username: 'Operator', displayName: 'Operator', role: 'Operator' },
  },
  viewer: {
    password: '123',
    user: { username: 'Viewer', displayName: 'Viewer', role: 'Viewer' },
  },
};

export const useAuthStore = create<AuthStore>((set) => ({
  user: ACCOUNTS.fujicac.user,
  loginModalOpen: false,
  openLoginModal: () => set({ loginModalOpen: true }),
  closeLoginModal: () => set({ loginModalOpen: false }),
  login: (username, password) => {
    const key = username.trim().toLowerCase();
    const rec = ACCOUNTS[key];
    if (!rec || rec.password !== password) {
      return { ok: false, error: 'Invalid credentials (try Fujicac / 123 or Operator / 123)' };
    }
    set({ user: rec.user, loginModalOpen: false });
    return { ok: true };
  },
  logout: () => set({ user: ACCOUNTS.viewer.user }),
}));
