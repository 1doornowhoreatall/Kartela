'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSessionStore } from '@/store/use-session-store';
import AuditLogsPage from '@/components/dashboard/audit-page';

export default function AuditRoute() {
  const router = useRouter();
  const { user, isAuthenticated, hydrate } = useSessionStore();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (isAuthenticated === false) {
      router.replace('/login');
      return;
    }
    if (user?.role) {
      if (user.role === 'SUPER_ADMIN' || user.role === 'CLINIC_OWNER') {
        setAuthorized(true);
      } else {
        router.replace('/dashboard');
      }
    }
  }, [user, isAuthenticated, router]);

  if (!authorized) {
    return (
      <div className="flex h-64 items-center justify-center">
        <p className="text-slate-500 text-sm">Duke verifikuar aksesin...</p>
      </div>
    );
  }

  return <AuditLogsPage />;
}
