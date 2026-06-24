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
  Building2,
  Bell,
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

const NAV_ITEMS = [
 {
 key: 'dashboard',
 href: '/dashboard',
 icon: LayoutDashboard,
 roles: [
 'CLINIC_OWNER',
 'DOCTOR',
 'NURSE',
 'RECEPTIONIST',
 'ACCOUNTANT',
 'LABORATORY_STAFF',
 'SUPER_ADMIN',
 'PATIENT',
 ],
 },
 {
 key: 'patients',
 href: '/dashboard/patients',
 icon: Users,
 roles: [
 'CLINIC_OWNER',
 'DOCTOR',
 'NURSE',
 'RECEPTIONIST',
 'LABORATORY_STAFF',
 'ACCOUNTANT',
 'SUPER_ADMIN',
 ],
 },
 {
  key: 'calendar',
  href: '/dashboard/calendar',
  icon: Calendar,
  roles: ['CLINIC_OWNER', 'DOCTOR', 'NURSE', 'RECEPTIONIST', 'SUPER_ADMIN', 'PATIENT'],
 },
 {
  key: 'availability',
  href: '/dashboard/availability',
  icon: CalendarClock,
  roles: ['CLINIC_OWNER', 'DOCTOR', 'NURSE', 'SUPER_ADMIN'],
 },
 {
  key: 'telemedicine',
  href: '/dashboard/telemedicine',
  icon: Video,
  roles: ['CLINIC_OWNER', 'DOCTOR', 'NURSE', 'RECEPTIONIST', 'SUPER_ADMIN'],
 },
 {
  key: 'prescriptions',
  href: '/dashboard/prescriptions',
  icon: ClipboardList,
  roles: ['CLINIC_OWNER', 'DOCTOR', 'NURSE', 'SUPER_ADMIN', 'PATIENT'],
 },
 {
 key: 'billing',
 href: '/dashboard/billing',
 icon: CreditCard,
 roles: ['CLINIC_OWNER', 'DOCTOR', 'RECEPTIONIST', 'ACCOUNTANT', 'SUPER_ADMIN', 'PATIENT'],
 },
 {
 key: 'inventory',
 href: '/dashboard/inventory',
 icon: Package,
 roles: ['CLINIC_OWNER', 'DOCTOR', 'NURSE', 'RECEPTIONIST', 'ACCOUNTANT', 'SUPER_ADMIN'],
 },
 {
  key: 'laboratories',
  href: '/dashboard/labs',
  icon: FlaskConical,
  roles: [
  'CLINIC_OWNER',
  'DOCTOR',
  'NURSE',
  'RECEPTIONIST',
  'LABORATORY_STAFF',
  'SUPER_ADMIN',
  'PATIENT',
  ],
 },
 {
  key: 'imaging',
  href: '/dashboard/imaging',
  icon: ScanLine,
  roles: [
  'CLINIC_OWNER',
  'DOCTOR',
  'NURSE',
  'LABORATORY_STAFF',
  'SUPER_ADMIN',
  ],
 },
 {
  key: 'reports',
  href: '/dashboard/reports',
  icon: BarChart3,
  roles: ['CLINIC_OWNER', 'DOCTOR', 'ACCOUNTANT', 'SUPER_ADMIN'],
 },
 {
 key: 'users',
 href: '/dashboard/users',
 icon: UserCog,
 roles: ['CLINIC_OWNER', 'SUPER_ADMIN'],
 },
  {
    key: 'settings',
    href: '/dashboard/settings',
    icon: Settings,
    roles: [
    'CLINIC_OWNER',
    'DOCTOR',
    'NURSE',
    'RECEPTIONIST',
    'ACCOUNTANT',
    'LABORATORY_STAFF',
    'SUPER_ADMIN',
    'PATIENT',
    ],
  },
  {
    key: 'branding',
    href: '/dashboard/settings/branding',
    icon: Palette,
    roles: ['CLINIC_OWNER', 'SUPER_ADMIN'],
  },
  {
    key: 'clinic_profile',
    href: '/dashboard/settings/clinic',
    icon: Building2,
    roles: ['CLINIC_OWNER', 'SUPER_ADMIN'],
  },
  {
    key: 'notifications_settings',
    href: '/dashboard/settings/notifications',
    icon: Bell,
    roles: ['CLINIC_OWNER', 'DOCTOR', 'NURSE', 'RECEPTIONIST', 'PATIENT', 'SUPER_ADMIN'],
  },
  {
    key: 'sms',
    href: '/dashboard/sms',
    icon: MessageSquare,
    roles: ['CLINIC_OWNER', 'RECEPTIONIST', 'SUPER_ADMIN'],
  },
  {
    key: 'audit_trail',
    href: '/dashboard/audit',
    icon: Shield,
    roles: [
      'CLINIC_OWNER',
      'DOCTOR',
      'NURSE',
      'RECEPTIONIST',
      'ACCOUNTANT',
      'LABORATORY_STAFF',
      'SUPER_ADMIN',
    ],
  },
 {
  key: 'subscription',
  href: '/dashboard/subscription',
  icon: Crown,
  roles: ['CLINIC_OWNER', 'ACCOUNTANT', 'SUPER_ADMIN'],
 },
];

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

 useEffect(() => {
   setMounted(true);
 }, []);

 useEffect(() => {
  hydrate();
 }, [hydrate]);

 useEffect(() => {
  if (isAuthenticated === false && typeof window !== 'undefined') {
   router.replace('/login');
  } else if (isAuthenticated === true) {
   setAuthChecked(true);
  }
 }, [isAuthenticated, router]);

 useEffect(() => {
 if (user?.role && pathname) {
 const currentNav = NAV_ITEMS.find(
 (item) => pathname === item.href || pathname.startsWith(item.href + '/'),
 );
 if (currentNav && !currentNav.roles.includes(user.role)) {
 router.replace('/dashboard');
 }
 }
 }, [user?.role, pathname, router]);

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
 try {
 await apiClient.post('/auth/logout');
 } catch {
 // Clear local session even if server logout fails.
 }
 clearSession();
 router.replace('/login');
 }, [clearSession, router]);

 const visibleNavItems = NAV_ITEMS.filter(
 (item) => !user?.role || item.roles.includes(user.role),
 );

  const currentLang = i18n.language?.startsWith('sq') ? 'sq' : 'en';
  const displayName = [user?.first_name, user?.last_name].filter(Boolean).join(' ');
  const roleLabel = user?.role?.replace(/_/g, ' ') || 'USER';
  const honorific = user?.role === 'DOCTOR' ? 'Dr. ' : '';
  const initials = `${user?.first_name?.[0] ?? ''}${user?.last_name?.[0] ?? ''}`;

  const isFullScreen = pathname?.includes('/new') || pathname?.includes('/add') || pathname?.includes('/create');

 if (!authChecked) {
 return (
 <LoadingScreen message="Kartela EMR" submessage={t('common.loading_session')} />
 );
 }

  return (
  <div className="flex h-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,rgba(99,102,241,0.10),transparent_32%),linear-gradient(180deg,#f8fafc_0%,#eef2ff_100%)] text-slate-900 dark:bg-[radial-gradient(circle_at_top_left,rgba(113,112,255,0.16),transparent_34%),linear-gradient(180deg,#08090a_0%,#0f1011_100%)] dark:text-slate-100">
  {/* Mobile overlay */}
  {sidebarOpen && !isFullScreen && (
  <div
  className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm lg:hidden"
  onClick={() => setSidebarOpen(false)}
  />
  )}

  {/* Sidebar - hidden on full-screen pages */}
  {!isFullScreen && (
  <aside
  className={`
  fixed inset-y-0 left-0 z-50 flex flex-col border-r border-slate-200/70 bg-white/90 shadow-xl shadow-slate-200/40 backdrop-blur-2xl dark:border-white/10 dark:bg-[#0f1011]/92 dark:shadow-black/30
  transition-all duration-300 ease-in-out
  lg:relative lg:translate-x-0
  ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
  ${sidebarCollapsed && !sidebarOpen ? 'w-20' : 'w-64'}
  `}
  >
 {/* Sidebar header */}
  <div
  className={`
  flex items-center border-b border-slate-200/70 dark:border-white/10
  ${sidebarCollapsed && !sidebarOpen ? 'justify-center px-2 py-4' : 'justify-between px-4 py-4'}
  `}
  >
 <Link href="/dashboard" className="flex-shrink-0">
 <Logo
 size="sm"
 showText={!sidebarCollapsed || sidebarOpen}
 />
 </Link>
 <button
 onClick={() => setSidebarOpen(false)}
 className="min-h-11 min-w-11 rounded-md p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#0f1011] lg:hidden"
 aria-label="Close navigation"
 >
 <X className="h-5 w-5" />
 </button>
 </div>

 {/* Navigation */}
 <div className="flex-1 overflow-y-auto py-4">
 <nav className="space-y-0.5 px-2">
 {visibleNavItems.map((item) => {
 const isActive =
 pathname === item.href ||
 (item.href !== '/dashboard' && pathname.startsWith(item.href));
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
  group flex min-h-11 items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all
  focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#0f1011]
  ${sidebarCollapsed && !sidebarOpen ? 'justify-center px-2 rounded-lg' : ''}
  ${
  isActive
  ? 'bg-indigo-50 text-indigo-700 shadow-sm ring-1 ring-indigo-200/70 dark:bg-indigo-400/10 dark:text-indigo-200 dark:ring-indigo-400/20'
  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-slate-100'
  }
  `}
 >
 <Icon
 className={`
 h-5 w-5 flex-shrink-0 transition-colors
 ${isActive ? 'text-indigo-600 dark:text-indigo-300' : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300'}
 `}
 />
 {(!sidebarCollapsed || sidebarOpen) && (
 <span>{t(`nav.${item.key}`)}</span>
 )}
 </Link>
 );
 })}
 </nav>

  {/* Quick actions */}
  {(!sidebarCollapsed || sidebarOpen) && user?.role !== 'PATIENT' && (
  <div className="mt-8 px-4">
  <h3 className="mb-2 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
  {t('common.quick_access', 'Quick Access')}
  </h3>
  <div className="space-y-1">
   <button
   onClick={() => {
   router.push('/dashboard/patients/new');
   setSidebarOpen(false);
   }}
   className="group flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100/80 hover:text-slate-950 focus:outline-none dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-slate-100"
   >
   <div className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 group-hover:bg-emerald-100">
   <Plus className="h-3.5 w-3.5" />
   </div>
   <span>{t('patients.new_patient', 'New Patient')}</span>
   </button>
   <button
   onClick={() => {
   router.push('/dashboard/appointments/new');
   setSidebarOpen(false);
   }}
   className="group flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100/80 hover:text-slate-950 focus:outline-none dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-slate-100"
   >
   <div className="flex h-6 w-6 items-center justify-center rounded-md bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 group-hover:bg-sky-100">
   <Plus className="h-3.5 w-3.5" />
   </div>
   <span>{t('calendar.new_appointment', 'New Appointment')}</span>
   </button>
  </div>
  </div>
  )}
 </div>

 {/* Sidebar footer */}
 <div className="border-t border-slate-200/70 px-3 py-4 dark:border-white/10">
  <div
  className={`
  flex items-center gap-3 rounded-2xl border border-slate-200/70 bg-slate-50/90 p-2 dark:border-white/10 dark:bg-white/[0.04]
  ${sidebarCollapsed && !sidebarOpen ? 'flex-col gap-2' : ''}
  `}
  >
 <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-xs font-bold text-indigo-700 dark:border-indigo-400/20 dark:bg-indigo-400/10 dark:text-indigo-200">
 {initials || 'U'}
 </div>
 {(!sidebarCollapsed || sidebarOpen) && (
 <>
  <div className="min-w-0 flex-1">
  <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
  {honorific}
  {displayName}
  </p>
  <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
  {roleLabel}
  </p>
  </div>
 <button
 onClick={handleLogout}
 className="min-h-10 min-w-10 rounded-md p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-500"
 title={t('common.logout', 'Logout')}
 aria-label={t('common.logout', 'Logout')}
 >
 <LogOut className="h-4 w-4" />
 </button>
 </>
 )}
 </div>
 </div>

 {/* Collapse toggle (desktop only) */}
 <button
 onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
 className="absolute -right-4 top-1/2 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 shadow-sm transition hover:text-slate-600 dark:border-white/10 dark:bg-[#191a1b] dark:text-slate-400 dark:hover:text-slate-100 lg:flex"
 aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
 >
 {sidebarCollapsed ? (
 <ChevronRight className="h-3.5 w-3.5" />
 ) : (
 <ChevronLeft className="h-3.5 w-3.5" />
 )}
 </button>

 {/* Mobile collapse toggle inside sidebar */}
 <button
 onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
 className="flex min-h-11 w-full items-center justify-center border-t border-slate-200 py-2 text-slate-400 transition hover:text-slate-600 lg:hidden"
 aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
 >
 {sidebarCollapsed ? (
 <ChevronRight className="h-4 w-4" />
 ) : (
 <ChevronLeft className="h-4 w-4" />
 )}
  </button>
  </aside>
  )}

  {/* Main content area */}
  <div className="flex min-w-0 flex-1 flex-col">
  {/* Header / Topbar */}
  <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/70 bg-white/80 px-4 shadow-sm shadow-slate-200/30 backdrop-blur-2xl dark:border-white/10 dark:bg-[#0f1011]/85 dark:shadow-black/20 sm:px-6">
  <div className="flex flex-1 items-center gap-3">
  {!isFullScreen && (
  <button
  onClick={() => setSidebarOpen(true)}
  className="min-h-11 min-w-11 rounded-md p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 lg:hidden"
  aria-label="Open navigation"
  >
  <Menu className="h-5 w-5" />
  </button>
  )}
  {isFullScreen && (
  <button
  onClick={() => router.back()}
  className="flex min-h-11 items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
  aria-label="Go back"
  >
  <ChevronLeft className="h-4 w-4" />
  <span className="hidden sm:inline">{t('common.back', 'Back')}</span>
  </button>
  )}

  {!isFullScreen && <CommandPalette />}
  <PatientContextHeader />
  </div>

 <div className="flex items-center gap-1">
 {/* Theme Switcher */}
 {mounted && (
    <button
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      className="min-h-11 min-w-11 rounded-xl p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-slate-100"
      aria-label="Toggle theme"
    >
      {theme === 'dark' ? (
        <Sun className="h-4 w-4 text-amber-500" />
      ) : (
        <Moon className="h-4 w-4 text-slate-500" />
      )}
    </button>
  )}

 {/* Notifications */}
 <NotificationPanel />

 {/* Language switch */}
 <div className="relative" ref={langRef}>
 <button
 onClick={() => setLangOpen(!langOpen)}
 className="flex min-h-11 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-slate-100"
 aria-label={t('common.toggle_language', 'Toggle language')}
 >
 <Globe className="h-3.5 w-3.5 text-slate-400" />
 <span>{currentLang.toUpperCase()}</span>
 <ChevronDown
 className={`h-3 w-3 text-slate-400 transition-transform ${langOpen ? 'rotate-180' : ''}`}
 />
 </button>
 {langOpen && (
 <div className="absolute right-0 z-50 mt-1 w-36 rounded-xl border border-slate-200/70 bg-white/95 py-1 shadow-lg backdrop-blur-xl dark:border-white/10 dark:bg-[#191a1b]/95">
 <button
 onClick={() => {
 i18n.changeLanguage('sq');
 setLangOpen(false);
 }}
 className={`block w-full px-3 py-2 text-left text-xs transition ${
 currentLang === 'sq'
 ? 'bg-sky-50 text-sky-700 font-medium'
 : 'text-slate-600 hover:bg-slate-50'
 }`}
 >
 SQ Shqip
 </button>
 <button
 onClick={() => {
 i18n.changeLanguage('en');
 setLangOpen(false);
 }}
 className={`block w-full px-3 py-2 text-left text-xs transition ${
 currentLang === 'en'
 ? 'bg-sky-50 text-sky-700 font-medium'
 : 'text-slate-600 hover:bg-slate-50'
 }`}
 >
 EN English
 </button>
 </div>
 )}
 </div>

 {/* User avatar */}
 <div className="ml-1 flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-xs font-bold text-indigo-700 dark:border-indigo-400/20 dark:bg-indigo-400/10 dark:text-indigo-200">
 {initials || 'U'}
 </div>
 </div>
 </header>

  {/* Skip to content link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[200] focus:rounded-lg focus:bg-sky-600 focus:px-4 focus:py-2 focus:text-white focus:shadow-lg"
      >
        Skip to content
      </a>

      {/* Main content */}
  <main id="main-content" className={`flex-1 overflow-y-auto ${isFullScreen ? 'p-0' : 'p-4 sm:p-6 lg:p-8'}`}>
  <div className={isFullScreen ? '' : 'mx-auto max-w-7xl animate-kartela-fade-up'}>{children}</div>
  </main>
 </div>
 </div>
 );
}
