'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Shield, LayoutDashboard, Building2, Users, CreditCard, LogOut, ScrollText, Layers, FileText, HelpCircle, Mail } from 'lucide-react';
import { useAdminSessionStore } from '@/store/use-admin-session-store';
import adminApiClient from '@/lib/admin-api-client';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isLoading, hydrate, clearSession, admin } = useAdminSessionStore();

  const NAV = [
    { label: t('admin.dashboard.platform_overview'), href: '/admin', icon: LayoutDashboard },
    { label: t('admin.tenants.clinics'), href: '/admin/tenants', icon: Building2 },
    { label: t('admin.users.users'), href: '/admin/users', icon: Users },
    { label: t('admin.subscriptions.subscriptions'), href: '/admin/subscriptions', icon: CreditCard },
    { label: t('admin.plans.subscription_plans'), href: '/admin/plans', icon: Layers },
    { label: t('admin.blog.title'), href: '/admin/blog', icon: FileText },
    { label: t('admin.help.title'), href: '/admin/help', icon: HelpCircle },
    { label: t('admin.messages.title'), href: '/admin/messages', icon: Mail },
    { label: t('admin.audit.audit_logs'), href: '/admin/audit', icon: ScrollText },
  ];

  useEffect(() => {
    hydrate();
  }, []);

  useEffect(() => {
    if (!isLoading && !isAuthenticated && pathname !== '/admin/login') {
      router.push('/admin/login');
    }
  }, [isLoading, isAuthenticated, pathname, router]);

  // Show nothing while verifying session
  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="h-8 w-8 border-2 border-sky-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Not authenticated and not on login page — guard will redirect in useEffect
  if (!isAuthenticated && pathname !== '/admin/login') {
    return null;
  }

  // On login page while authenticated — redirect to dashboard
  if (isAuthenticated && pathname === '/admin/login') {
    router.push('/admin');
    return null;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Nav */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center gap-6">
              <Link href="/admin" className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-sky-500/20 flex items-center justify-center">
                  <Shield className="h-4 w-4 text-sky-400" />
                </div>
                <span className="font-bold text-white">{t('admin.dashboard.platform_admin')}</span>
              </Link>
              <nav className="hidden md:flex items-center gap-1">
                {NAV.map((item) => {
                  const Icon = item.icon;
                  const active = item.href === '/admin'
                    ? pathname === '/admin'
                    : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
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
                <span className="hidden sm:inline text-sm text-slate-400">
                  {admin.first_name} {admin.last_name}
                </span>
              )}
              <button
                onClick={async () => {
                  try {
                    await adminApiClient.post('/admin/auth/logout');
                  } finally {
                    clearSession();
                    router.push('/admin/login');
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
      <div className="md:hidden border-b border-slate-800 bg-slate-900 overflow-x-auto">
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
