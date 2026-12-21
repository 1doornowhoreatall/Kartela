import axios from 'axios';
import { useAdminSessionStore } from '@/store/use-admin-session-store';

const adminApiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

// The backend's double-submit CSRF guard requires X-CSRF-TOKEN to match the
// csrfToken cookie on every POST/PATCH/DELETE. Fetch a fresh token pair before
// each mutation (GET is a safe method and is exempt from CSRF).
adminApiClient.interceptors.request.use(async (config) => {
  const method = (config.method || 'get').toLowerCase();
  if (!['get', 'head', 'options'].includes(method)) {
    try {
      const tokenRes = await adminApiClient.get('/admin/csrf-token');
      const token = tokenRes.data?.csrfToken ?? tokenRes.data?.data?.csrfToken;
      if (token) {
        (config.headers as any)['X-CSRF-TOKEN'] = token;
      }
    } catch {
      // Let the request proceed; the guard will return a clear 401 if missing.
    }
  }
  return config;
});

// Unwrap {success, data} envelope from backend ResponseTransformInterceptor
adminApiClient.interceptors.response.use(
  (response) => {
    if (response.data?.success && response.data?.data !== undefined) {
      response.data = response.data.data;
    }
    return response;
  },
  async (error) => {
    if (error.response?.status === 401) {
      useAdminSessionStore.getState().clearSession();
      if (typeof window !== 'undefined' && window.location.pathname !== '/admin/login') {
        window.location.replace('/admin/login');
      }
    }
    return Promise.reject(error);
  },
);

export default adminApiClient;
