import { create } from 'zustand';
import { setTenantId } from '@/lib/api-client';

interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  tenant_id: string;
  patient_id?: string | null;
  permissions?: string[];
  features?: string[];
  plan?: string | null;
  subscription_status?: string | null;
}

interface SessionState {
  user: User | null;
  isAuthenticated: boolean | null;
  setUser: (user: User) => void;
  clearSession: () => void;
  hydrate: () => Promise<boolean>;
}

export const useSessionStore = create<SessionState>((set, get) => ({
  user: null,
  isAuthenticated: null,

  setUser: (user) => {
    set({ user, isAuthenticated: true });
    setTenantId(user.tenant_id);
  },

  clearSession: () => {
    set({ user: null, isAuthenticated: false });
    setTenantId(null);
  },

  hydrate: async () => {
    if (typeof window === 'undefined') return false;

    try {
      const { default: apiClient } = await import('@/lib/api-client');
      const res = await apiClient.get('/auth/me');
      // /auth/me returns { user: { id, email, ... } } after envelope unwrapping
      const raw = res.data?.data || res.data;
      const userData = raw?.user || raw;
      if (userData?.id) {
        const user: User = {
          id: userData.id,
          email: userData.email,
          first_name: userData.first_name,
          last_name: userData.last_name,
          role: userData.role,
          tenant_id: userData.tenant_id,
          patient_id: userData.patient_id ?? null,
          permissions: Array.isArray(userData.permissions) ? userData.permissions : [],
          features: Array.isArray(userData.features) ? userData.features : [],
          plan: userData.plan ?? null,
          subscription_status: userData.subscription_status ?? null,
        };
        set({ user, isAuthenticated: true });
        setTenantId(user.tenant_id);
        return true;
      }
    } catch {
      // Server validation failed
    }

    set({ user: null, isAuthenticated: false });
    setTenantId(null);
    return false;
  },
}));
