'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  Calendar,
  ClipboardList,
  CreditCard,
  FlaskConical,
  BarChart3,
  UserCog,
  Settings,
  Shield,
  Crown,
  LogOut,
  MessageSquare,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Search,
  Globe,
  ChevronDown,
  Plus,
  ScanLine,
  Package,
  Video,
  Sun,
  Moon,
  CalendarClock,
  Palette,
  Stethoscope,
  TrendingUp,
  BellRing,
  Bell,
  RefreshCw,
  Wallet,
  Activity,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { Logo } from '@/components/brand/logo';
import { CommandPalette } from '@/components/dashboard/command-palette';
import { PatientContextHeader } from '@/components/dashboard/patient-context-header';
import { NotificationPanel } from '@/components/dashboard/notification-panel';
import { LoadingScreen } from '@/components/ui/loading-screen';
import { useSessionStore } from '@/store/use-session-store';
import apiClient from '@/lib/api-client';
import '@/lib/i18n';

type NavGroup = {
  label: string;
  items: NavItem[];
};

type NavItem = {
  key: string;
  href: string;
  icon: typeof LayoutDashboard;
  /** Any one of these permissions is enough (guard uses ANY, same as API). */
  permissions: string[];
  /** Plan feature required in addition to the permission. */
  feature?: 'emr' | 'appointments' | 'prescriptions' | 'billing' | 'lab' | 'imaging';
  badge?: string;
};

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'nav_group.clinical',
    items: [
      { key: 'dashboard', href: '/dashboard', icon: LayoutDashboard, permissions: ['dashboard.read'] },
      { key: 'patients', href: '/dashboard/patients', icon: Users, permissions: ['patients.demographics.read'], feature: 'emr' },
      { key: 'calendar', href: '/dashboard/calendar', icon: Calendar, permissions: ['appointments.read'], feature: 'appointments' },
      { key: 'availability', href: '/dashboard/availability', icon: CalendarClock, permissions: ['availability.read'], feature: 'appointments' },
      { key: 'waiting_room', href: '/dashboard/waiting-room', icon: CalendarClock, permissions: ['queue.read'], feature: 'appointments' },
      { key: 'prescriptions', href: '/dashboard/prescriptions', icon: ClipboardList, permissions: ['prescriptions.read'], feature: 'prescriptions' },
      // Telemedicine is intentionally not exposed until a provider is wired up
      // and enabled in a plan. Direct URL visits show the honest 403 message.
      { key: 'patient_portal', href: '/dashboard/patient-portal', icon: Users, permissions: ['portal.self'] },
    ],
  },
  {
    label: 'nav_group.diagnostics',
    items: [
      { key: 'laboratories', href: '/dashboard/labs', icon: FlaskConical, permissions: ['labs.read'], feature: 'lab' },
      { key: 'imaging', href: '/dashboard/imaging', icon: ScanLine, permissions: ['imaging.read'], feature: 'imaging' },
    ],
  },
  {
    label: 'nav_group.management',
    items: [
      { key: 'recall', href: '/dashboard/recall', icon: BellRing, permissions: ['recall.read'], feature: 'appointments' },
      { key: 'recurring', href: '/dashboard/recurring', icon: RefreshCw, permissions: ['recurring.read'], feature: 'appointments' },
      { key: 'intake', href: '/dashboard/intake', icon: ClipboardList, permissions: ['intake.read'], feature: 'emr' },
      { key: 'payment_plans', href: '/dashboard/payment-plans', icon: Wallet, permissions: ['payment_plans.read'], feature: 'billing' },
      { key: 'billing', href: '/dashboard/billing', icon: CreditCard, permissions: ['billing.read'], feature: 'billing' },
      { key: 'inventory', href: '/dashboard/inventory', icon: Package, permissions: ['inventory.read'] },
      { key: 'reports', href: '/dashboard/reports', icon: BarChart3, permissions: ['reports.read'] },
      { key: 'analytics', href: '/dashboard/analytics', icon: TrendingUp, permissions: ['analytics.read'] },
      { key: 'users', href: '/dashboard/users', icon: UserCog, permissions: ['staff.manage'] },
    ],
  },
  {
    label: 'nav_group.system',
    items: [
      { key: 'settings', href: '/dashboard/settings', icon: Settings, permissions: ['account.self'] },
      { key: 'notification_prefs', href: '/dashboard/notifications', icon: Bell, permissions: ['account.self'] },
      { key: 'branding', href: '/dashboard/settings/branding', icon: Palette, permissions: ['settings.manage'] },
      { key: 'sms', href: '/dashboard/sms', icon: MessageSquare, permissions: ['sms.read'] },
      { key: 'audit_trail', href: '/dashboard/audit', icon: Shield, permissions: ['audit.read'] },
      { key: 'monitoring', href: '/dashboard/monitoring', icon: Activity, permissions: ['monitoring.read'] },
      { key: 'subscription', href: '/dashboard/subscription', icon: Crown, permissions: ['subscription.read'] },
    ],
  },
];

/**
 * Route-level guards that are narrower than the sidebar item they sit under.
 * Checked before the nav-prefix match. Keep the list ordered most-specific first.
 */
const ROUTE_PERMISSION_OVERRIDES: Array<[RegExp, string]> = [
  [/^\/dashboard\/patients\/new(?:\/|$)/, 'patients.create'],
  [/^\/dashboard\/patients\/[^/]+\/soap(?:\/|$)/, 'clinical.write'],
  [/^\/dashboard\/users\/new(?:\/|$)/, 'staff.manage'],
  [/^\/dashboard\/labs\/new(?:\/|$)/, 'labs.order'],
  [/^\/dashboard\/imaging\/new(?:\/|$)/, 'imaging.order'],
  [/^\/dashboard\/prescriptions\/new(?:\/|$)/, 'prescriptions.write'],
  [/^\/dashboard\/settings\/branding(?:\/|$)/, 'settings.manage'],
];

function canSeeItem(item: NavItem, user: any): boolean {
  const perms: string[] = Array.isArray(user?.permissions) ? user.permissions : [];
  const features: string[] = Array.isArray(user?.features) ? user.features : [];
  if (!item.permissions.some((p) => perms.includes(p))) return false;
  if (item.feature && !features.includes(item.feature)) return false;
  return true;
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const { user, isAuthenticated, hydrate, clearSession } = useSessionStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => { hydrate(); }, [hydrate]);

  useEffect(() => {
    if (isAuthenticated === false && typeof window !== 'undefined') {
      router.replace('/login');
    } else if (isAuthenticated === true) {
      setAuthChecked(true);
    }
  }, [isAuthenticated, router]);

  useEffect(() => {
    if (!user?.role || !pathname || !Array.isArray(user.permissions)) return;
    const perms: string[] = user.permissions;
    const override = ROUTE_PERMISSION_OVERRIDES.find(([pattern]) => pattern.test(pathname));
    if (override) {
      if (!perms.includes(override[1])) router.replace('/dashboard');
      return;
    }
    const allItems = NAV_GROUPS.flatMap((g) => g.items).sort((a, b) => b.href.length - a.href.length);
    const currentNav = allItems.find(
      (item) => pathname === item.href || pathname.startsWith(item.href + '/'),
    );
    if (currentNav && !canSeeItem(currentNav, user)) {
      router.replace('/dashboard');
    }
  }, [user?.role, user?.permissions, user?.features, pathname, router]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = useCallback(async () => {
    try { await apiClient.post('/auth/logout'); } catch { /* ignore */ }
    clearSession();
    router.replace('/login');
  }, [clearSession, router]);

  const allNavItems = NAV_GROUPS.flatMap(g => g.items);
  const visibleGroups = NAV_GROUPS.map(g => ({
    ...g,
    items: g.items.filter(item => canSeeItem(item, user)),
  })).filter(g => g.items.length > 0);

  const currentLang = i18n.language?.startsWith('sq') ? 'sq' : 'en';
  const displayName = [user?.first_name, user?.last_name].filter(Boolean).join(' ');
  const roleLabel = user?.role ? t(`roles.${user.role.toLowerCase()}`, user.role.replace(/_/g, ' ')) : '';
  const honorific = user?.role === 'DOCTOR' ? 'Dr. ' : '';
  const initials = `${user?.first_name?.[0] ?? ''}${user?.last_name?.[0] ?? ''}`;
  const isFullScreen = pathname?.includes('/new') || pathname?.includes('/add') || pathname?.includes('/create');

  if (!authChecked) {
    return <LoadingScreen message="Kartela EMR" submessage={t('common.loading_session')} />;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-[#0a0b0d]">
      {/* Mobile overlay */}
      {sidebarOpen && !isFullScreen && (
        <div className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      {!isFullScreen && (
        <aside className={`
          fixed inset-y-0 left-0 z-50 flex flex-col bg-white dark:bg-[#0f1011] border-r border-slate-200 dark:border-slate-800
          transition-all duration-300 ease-in-out lg:relative lg:translate-x-0
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
          ${sidebarCollapsed && !sidebarOpen ? 'w-[68px]' : 'w-64'}
        `}>
          {/* Sidebar header */}
          <div className={`flex h-16 items-center border-b border-slate-200 dark:border-slate-800 ${sidebarCollapsed && !sidebarOpen ? 'justify-center px-2' : 'justify-between px-4'}`}>
            <Link href="/dashboard" className="flex-shrink-0">
              <Logo size="sm" showText={!sidebarCollapsed || sidebarOpen} />
            </Link>
            <button onClick={() => setSidebarOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 lg:hidden" aria-label="Close navigation">
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Navigation */}
          <div className="flex-1 overflow-y-auto py-3">
            {visibleGroups.map((group) => (
              <div key={group.label} className="mb-4">
                {(!sidebarCollapsed || sidebarOpen) && (
                  <h3 className="mb-1 px-5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {t(group.label, group.label.split('.')[1])}
                  </h3>
                )}
                <nav className="space-y-0.5 px-2">
                  {group.items.map((item) => {
                    const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.key}
                        href={item.href}
                        onClick={() => setSidebarOpen(false)}
                        aria-current={isActive ? 'page' : undefined}
                        aria-label={t(`nav.${item.key}`)}
                        title={sidebarCollapsed && !sidebarOpen ? t(`nav.${item.key}`) : undefined}
                        className={`
                          group flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all
                          ${sidebarCollapsed && !sidebarOpen ? 'justify-center px-2' : ''}
                          ${isActive
                            ? 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                          }
                        `}
                      >
                        <Icon className={`h-5 w-5 flex-shrink-0 ${isActive ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300'}`} />
                        {(!sidebarCollapsed || sidebarOpen) && <span>{t(`nav.${item.key}`)}</span>}
                        {isActive && (!sidebarCollapsed || sidebarOpen) && <div className="ml-auto h-1.5 w-1.5 rounded-full bg-sky-500" />}
                      </Link>
                    );
                  })}
                </nav>
              </div>
            ))}

            {/* Quick actions */}
            {(!sidebarCollapsed || sidebarOpen) &&
              user?.role !== 'PATIENT' &&
              (user?.permissions?.includes('patients.create') || user?.permissions?.includes('appointments.write')) && (
              <div className="mt-2 px-3">
                <div className="rounded-xl bg-gradient-to-br from-sky-50 to-indigo-50 dark:from-sky-950/30 dark:to-indigo-950/30 p-3 border border-sky-100 dark:border-sky-900/50">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">{t('common.quick_access')}</p>
                  <div className="flex flex-col gap-1">
                    {user?.permissions?.includes('patients.create') && (
                      <button
                        onClick={() => { router.push('/dashboard/patients/new'); setSidebarOpen(false); }}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-white dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
                      >
                        <div className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400">
                          <Plus className="h-3.5 w-3.5" />
                        </div>
                        {t('patients.new_patient')}
                      </button>
                    )}
                    {user?.permissions?.includes('appointments.write') && (
                      <button
                        onClick={() => { router.push('/dashboard/appointments/new'); setSidebarOpen(false); }}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-white dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
                      >
                        <div className="flex h-6 w-6 items-center justify-center rounded-md bg-sky-100 text-sky-600 dark:bg-sky-900/40 dark:text-sky-400">
                          <Plus className="h-3.5 w-3.5" />
                        </div>
                        {t('calendar.new_appointment')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sidebar footer — user card */}
          <div className="border-t border-slate-200 dark:border-slate-800 p-3">
            <div className={`flex items-center gap-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 p-2.5 ${sidebarCollapsed && !sidebarOpen ? 'flex-col gap-2' : ''}`}>
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 to-indigo-500 text-xs font-bold text-white">
                {initials || 'U'}
              </div>
              {(!sidebarCollapsed || sidebarOpen) && (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-200">{honorific}{displayName}</p>
                    <p className="truncate text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">{roleLabel}</p>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20 transition-colors"
                    title={t('common.logout')}
                    aria-label={t('common.logout')}
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Collapse toggle (desktop) */}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="absolute -right-3 top-20 hidden h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 shadow-sm transition hover:text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-slate-100 lg:flex"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
          </button>
        </aside>
      )}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header / Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0f1011]/80 px-4 backdrop-blur-xl">
          <div className="flex flex-1 items-center gap-3 min-w-0">
            {!isFullScreen && (
              <button
                onClick={() => setSidebarOpen(true)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100 lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
            )}
            {isFullScreen && (
              <button
                onClick={() => router.back()}
                className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
                aria-label="Go back"
              >
                <ChevronLeft className="h-4 w-4" />
                <span className="hidden sm:inline">{t('common.back')}</span>
              </button>
            )}

            {!isFullScreen && <CommandPalette />}
            <div className="hidden sm:block min-w-0 flex-1">
              <PatientContextHeader />
            </div>
          </div>

          <div className="flex items-center gap-1 flex-shrink-0">
            {/* Theme Switcher */}
            {mounted && (
              <button
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="rounded-lg p-2.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors"
                aria-label="Toggle theme"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-500" /> : <Moon className="h-4 w-4" />}
              </button>
            )}

            {/* Notifications */}
            <NotificationPanel />

            {/* Language switch */}
            <div className="relative" ref={langRef}>
              <button
                onClick={() => setLangOpen(!langOpen)}
                className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors"
                aria-label={t('common.toggle_language')}
              >
                <span className="text-sm leading-none" aria-hidden="true">{currentLang === 'sq' ? '🇦🇱' : '🇬🇧'}</span>
                <span className="hidden sm:inline">{currentLang === 'sq' ? t('common.lang_sq') : t('common.lang_en')}</span>
                <ChevronDown className={`h-3 w-3 hidden sm:block transition-transform ${langOpen ? 'rotate-180' : ''}`} />
              </button>
              {langOpen && (
                <div className="absolute right-0 z-50 mt-1 w-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-1 shadow-lg">
                  <button
                    onClick={() => {
                      i18n.changeLanguage('sq');
                      document.documentElement.lang = 'sq';
                      setLangOpen(false);
                    }}
                    className={`flex items-center gap-2 w-full px-3 py-2 text-left text-xs transition ${currentLang === 'sq' ? 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300 font-medium' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                  >
                    <span className="text-sm" aria-hidden="true">🇦🇱</span>
                    {t('common.lang_sq')}
                  </button>
                  <button
                    onClick={() => {
                      i18n.changeLanguage('en');
                      document.documentElement.lang = 'en';
                      setLangOpen(false);
                    }}
                    className={`flex items-center gap-2 w-full px-3 py-2 text-left text-xs transition ${currentLang === 'en' ? 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300 font-medium' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                  >
                    <span className="text-sm" aria-hidden="true">🇬🇧</span>
                    {t('common.lang_en')}
                  </button>
                </div>
              )}
            </div>

            {/* User avatar */}
            <div className="ml-1 flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 to-indigo-500 text-xs font-bold text-white">
              {initials || 'U'}
            </div>
          </div>
        </header>

        {/* Skip to content link */}
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[200] focus:rounded-lg focus:bg-sky-600 focus:px-4 focus:py-2 focus:text-white focus:shadow-lg">
          Skip to content
        </a>

        {/* Main content */}
        <main id="main-content" className={`flex-1 overflow-y-auto ${isFullScreen ? 'p-0' : 'p-4 sm:p-6 lg:p-8'}`}>
          <div className={isFullScreen ? '' : 'mx-auto max-w-7xl'}>{children}</div>
        </main>
      </div>
    </div>
  );
}
