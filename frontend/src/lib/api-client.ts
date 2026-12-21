import axios from 'axios';

// Global tenant ID holder — set after login/hydration
let currentTenantId: string | null = null;

export function setTenantId(id: string | null) {
  currentTenantId = id;
}

export function getTenantId(): string | null {
  return currentTenantId;
}

const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor: add X-Tenant-ID header
apiClient.interceptors.request.use(
  (config) => {
    if (currentTenantId) {
      config.headers['X-Tenant-ID'] = currentTenantId;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Response interceptor: unwrap success envelope
apiClient.interceptors.response.use(
  (response) => {
    if (response.data?.success && response.data?.data !== undefined) {
      response.data = response.data.data;
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    const requestUrl = String(originalRequest?.url || '');
    const isAuthEndpoint = requestUrl.includes('/auth/login')
      || requestUrl.includes('/auth/register')
      || requestUrl.includes('/auth/google')
      || requestUrl.includes('/auth/mfa/verify')
      || requestUrl.includes('/auth/forgot-password')
      || requestUrl.includes('/auth/reset-password');

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;

      try {
        await axios.post(
          `${apiClient.defaults.baseURL}/auth/refresh`,
          {},
          { withCredentials: true },
        );
        return apiClient(originalRequest);
      } catch (refreshError) {
        // Only bounce to the login screen from the authenticated app. The
        // landing page (and other public pages) call /auth/me to decide whether
        // to show a "Dashboard" button; a 401 there must not navigate a visitor
        // away from the marketing page.
        const onProtectedRoute =
          typeof window !== 'undefined' && window.location.pathname.startsWith('/dashboard');
        if (onProtectedRoute && window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  },
);

export default apiClient;
