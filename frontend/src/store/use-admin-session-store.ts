import { create } from 'zustand';
import adminApiClient from '@/lib/admin-api-client';

interface Admin {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
}

interface AdminSessionState {
  admin: Admin | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setAdmin: (admin: Admin) => void;
  clearSession: () => void;
  hydrate: () => Promise<void>;
}

export const useAdminSessionStore = create<AdminSessionState>((set, get) => ({
  admin: null,
  isAuthenticated: false,
  isLoading: true,

  setAdmin: (admin) => {
    set({ admin, isAuthenticated: true, isLoading: false });
  },

  clearSession: () => {
    set({ admin: null, isAuthenticated: false, isLoading: false });
  },

  hydrate: async () => {
    try {
      const res = await adminApiClient.get('/admin/auth/me');
      if (res.data?.admin) {
        const admin = res.data.admin;
        set({ admin, isAuthenticated: true, isLoading: false });
      } else {
        get().clearSession();
      }
    } catch {
      get().clearSession();
    }
  },
}));
