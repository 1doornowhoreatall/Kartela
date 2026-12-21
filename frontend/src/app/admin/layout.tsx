'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Shield, LayoutDashboard, Building2, Users, CreditCard, LogOut, ScrollText, Layers, FileText, HelpCircle, Mail } from 'lucide-react';
import { useAdminSessionStore } from '@/store/use-admin-session-store';
import adminApiClient from '@/lib/admin-api-client';
import AdminSessionManager from '@/components/admin/admin-session-manager';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isLoading, hydrate, clearSession, admin } = useAdminSessionStore();
  const isLoginPage = pathname === '/admin/login';

  const NAV = [
    { label: t('admin.nav.overview'), href: '/admin', icon: LayoutDashboard },
    { label: t('admin.nav.clinics'), href: '/admin/tenants', icon: Building2 },
    { label: t('admin.nav.users'), href: '/admin/users', icon: Users },
    { label: t('admin.nav.subscriptions'), href: '/admin/subscriptions', icon: CreditCard },
    { label: t('admin.nav.plans'), href: '/admin/plans', icon: Layers },
    { label: t('admin.nav.blog'), href: '/admin/blog', icon: FileText },
    { label: t('admin.nav.help'), href: '/admin/help', icon: HelpCircle },
    { label: t('admin.nav.messages'), href: '/admin/messages', icon: Mail },
    { label: t('admin.nav.audit'), href: '/admin/audit', icon: ScrollText },
  ];

  useEffect(() => {
    if (isLoginPage) {
      // No session probe on the unauthenticated login screen. Avoiding a 401
      // here also prevents a late hydrate failure from clearing a fresh login.
      if (!useAdminSessionStore.getState().isAuthenticated) {
        clearSession();
      }
      return;
    }
    hydrate();
  }, [isLoginPage, hydrate, clearSession]);

  useEffect(() => {
    if (!isLoading && !isAuthenticated && !isLoginPage) {
      router.push('/admin/login');
    }
  }, [isLoading, isAuthenticated, isLoginPage, router]);

  useEffect(() => {
    if (!isLoading && isAuthenticated && isLoginPage) {
      router.replace('/admin');
    }
  }, [isLoading, isAuthenticated, isLoginPage, router]);

  // Show nothing while verifying session
  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="h-8 w-8 border-2 border-sky-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Not authenticated and not on login page — guard will redirect in useEffect
  if (!isAuthenticated && !isLoginPage) {
    return null;
  }

  // On login page while authenticated — redirect to dashboard
  if (isAuthenticated && isLoginPage) {
    return null;
  }

  // Login is a standalone screen: no admin header/nav/Logout chrome after logout.
  if (isLoginPage) {
    return <div className="min-h-screen bg-slate-950 text-slate-100">{children}</div>;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <AdminSessionManager />
      {/* Top Nav */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <div className="flex min-w-0 flex-1 items-center gap-6">
              <Link href="/admin" className="flex flex-shrink-0 items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-sky-500/20 flex items-center justify-center">
                  <Shield className="h-4 w-4 text-sky-400" />
                </div>
                <span className="font-bold text-white">{t('admin.dashboard.platform_admin')}</span>
              </Link>
              <nav className="hidden min-w-0 flex-1 items-center gap-1 overflow-x-auto lg:flex">
                {NAV.map((item) => {
                  const Icon = item.icon;
                  const active = item.href === '/admin'
                    ? pathname === '/admin'
                    : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-[13px] font-medium transition ${
                        active
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>
            <div className="flex items-center gap-4">
              {admin && (
                <span className="hidden 2xl:inline text-sm text-slate-400">
                  {admin.first_name} {admin.last_name}
                </span>
              )}
              <button
                onClick={async () => {
                  try {
                    await adminApiClient.post('/admin/auth/logout');
                  } finally {
                    clearSession();
                    // Replace the dashboard history entry and drop router cache.
                    if (typeof window !== 'undefined') {
                      window.location.replace('/admin/login');
                    } else {
                      router.replace('/admin/login');
                    }
                  }
                }}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">{t('login.logout')}</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile nav */}
      <div className="border-b border-slate-800 bg-slate-900 overflow-x-auto lg:hidden">
        <div className="flex items-center gap-1 px-4 py-2">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = item.href === '/admin'
              ? pathname === '/admin'
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition ${
                  active
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">{children}</main>
    </div>
  );
}
