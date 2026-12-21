import axios, { type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios';
import { useAdminSessionStore } from '@/store/use-admin-session-store';

export type AdminApiRequestConfig = AxiosRequestConfig & {
  skipAdminAuthRetry?: boolean;
};

type AdminInternalRequestConfig = InternalAxiosRequestConfig & {
  skipAdminAuthRetry?: boolean;
  adminAuthRetried?: boolean;
};

const adminApiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

let refreshPromise: Promise<void> | null = null;

function refreshAdminSession() {
  if (!refreshPromise) {
    // Share one refresh across simultaneous 401s. The marker prevents a failed
    // refresh from recursively trying to refresh itself.
    refreshPromise = adminApiClient
      .post('/admin/auth/refresh', undefined, { skipAdminAuthRetry: true } as AdminApiRequestConfig)
      .then(() => undefined)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

function endAdminSession() {
  useAdminSessionStore.getState().clearSession();
  if (typeof window !== 'undefined' && window.location.pathname !== '/admin/login') {
    window.location.replace('/admin/login');
  }
}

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
    const config = error.config as AdminInternalRequestConfig | undefined;
    const url = config?.url || '';
    const isLogin = url.includes('/admin/auth/login');
    const isLogout = url.includes('/admin/auth/logout');
    const isCsrf = url.includes('/admin/csrf-token');
    const onLoginPage = typeof window !== 'undefined' && window.location.pathname === '/admin/login';

    if (
      error.response?.status === 401 &&
      config &&
      !config.adminAuthRetried &&
      !config.skipAdminAuthRetry &&
      !isLogin &&
      !isLogout &&
      !isCsrf &&
      !onLoginPage
    ) {
      config.adminAuthRetried = true;
      try {
        await refreshAdminSession();
      } catch {
        endAdminSession();
        return Promise.reject(error);
      }

      // Re-run the original request (including its mutation CSRF interceptor)
      // exactly once with the replacement admin cookie.
      return adminApiClient(config);
    }

    if (error.response?.status === 401 && !isLogin && !isLogout && !isCsrf && !onLoginPage) {
      endAdminSession();
    }
    return Promise.reject(error);
  },
);

export default adminApiClient;
