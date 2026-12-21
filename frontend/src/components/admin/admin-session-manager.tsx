'use client';

import { useEffect, useRef } from 'react';
import adminApiClient, { type AdminApiRequestConfig } from '@/lib/admin-api-client';
import { useAdminSessionStore } from '@/store/use-admin-session-store';

const REFRESH_INTERVAL_MS = 10 * 60 * 1000;

/** Keeps the short-lived admin cookie fresh only while this tab is visible. */
export default function AdminSessionManager() {
  const isAuthenticated = useAdminSessionStore((state) => state.isAuthenticated);
  const inFlight = useRef(false);
  const lastRefresh = useRef(Date.now());

  useEffect(() => {
    if (!isAuthenticated) return;

    let disposed = false;
    const refresh = async (force = false) => {
      if (disposed || document.hidden || inFlight.current) return;
      if (!force && Date.now() - lastRefresh.current < REFRESH_INTERVAL_MS) return;

      inFlight.current = true;
      try {
        await adminApiClient.post('/admin/auth/refresh', undefined, {
          skipAdminAuthRetry: true,
        } as AdminApiRequestConfig);
        lastRefresh.current = Date.now();
      } catch {
        // A 401 is handled centrally by adminApiClient. Other failures are
        // retried on the next visible interval without creating a tight loop.
      } finally {
        inFlight.current = false;
      }
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) void refresh();
    };
    const interval = window.setInterval(() => void refresh(true), REFRESH_INTERVAL_MS);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      disposed = true;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isAuthenticated]);

  return null;
}
