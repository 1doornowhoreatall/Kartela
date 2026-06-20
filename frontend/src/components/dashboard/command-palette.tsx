'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import {
  Search,
  LayoutDashboard,
  Users,
  Calendar,
  Receipt,
  Pill,
  FlaskConical,
  Settings,
  Plus,
  Video,
  FileText,
  BarChart3,
  MessageSquare,
  ClipboardCheck,
  CreditCard,
  ScanLine,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSessionStore } from '@/store/use-session-store';
import { cn } from '@/lib/utils';

export function CommandPalette() {
 const [open, setOpen] = React.useState(false);
 const router = useRouter();
 const { t } = useTranslation();
 const { user } = useSessionStore();

 React.useEffect(() => {
 const down = (e: KeyboardEvent) => {
 if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
 e.preventDefault();
 setOpen((open) => !open);
 }
 };

 document.addEventListener('keydown', down);
 return () => document.removeEventListener('keydown', down);
 }, []);

 const runCommand = React.useCallback((command: () => void) => {
 setOpen(false);
 command();
 }, []);

 const NAV_ITEMS = [
 { key: 'dashboard', href: '/dashboard', icon: LayoutDashboard, roles: ['CLINIC_OWNER', 'DOCTOR', 'NURSE', 'RECEPTIONIST', 'ACCOUNTANT', 'LABORATORY_STAFF', 'SUPER_ADMIN', 'PATIENT'] },
 { key: 'patients', href: '/dashboard/patients', icon: Users, roles: ['CLINIC_OWNER', 'DOCTOR', 'NURSE', 'RECEPTIONIST', 'LABORATORY_STAFF', 'ACCOUNTANT', 'SUPER_ADMIN'] },
 { key: 'calendar', href: '/dashboard/calendar', icon: Calendar, roles: ['CLINIC_OWNER', 'DOCTOR', 'NURSE', 'RECEPTIONIST', 'SUPER_ADMIN', 'PATIENT'] },
 { key: 'telemedicine', href: '/dashboard/telemedicine', icon: Video, roles: ['CLINIC_OWNER', 'DOCTOR', 'NURSE', 'RECEPTIONIST', 'SUPER_ADMIN'] },
 { key: 'prescriptions', href: '/dashboard/prescriptions', icon: Pill, roles: ['CLINIC_OWNER', 'DOCTOR', 'NURSE', 'SUPER_ADMIN', 'PATIENT'] },
 { key: 'billing', href: '/dashboard/billing', icon: Receipt, roles: ['CLINIC_OWNER', 'DOCTOR', 'RECEPTIONIST', 'ACCOUNTANT', 'SUPER_ADMIN', 'PATIENT'] },
 { key: 'laboratories', href: '/dashboard/labs', icon: FlaskConical, roles: ['CLINIC_OWNER', 'DOCTOR', 'NURSE', 'RECEPTIONIST', 'LABORATORY_STAFF', 'SUPER_ADMIN', 'PATIENT'] },
 { key: 'imaging', href: '/dashboard/imaging', icon: ScanLine, roles: ['CLINIC_OWNER', 'DOCTOR', 'NURSE', 'LABORATORY_STAFF', 'SUPER_ADMIN'] },
 { key: 'reports', href: '/dashboard/reports', icon: BarChart3, roles: ['CLINIC_OWNER', 'DOCTOR', 'ACCOUNTANT', 'SUPER_ADMIN'] },
 { key: 'users', href: '/dashboard/users', icon: Users, roles: ['CLINIC_OWNER', 'SUPER_ADMIN'] },
 { key: 'sms', href: '/dashboard/sms', icon: MessageSquare, roles: ['CLINIC_OWNER', 'RECEPTIONIST', 'SUPER_ADMIN'] },
 { key: 'audit_trail', href: '/dashboard/audit', icon: ClipboardCheck, roles: ['CLINIC_OWNER', 'DOCTOR', 'NURSE', 'RECEPTIONIST', 'ACCOUNTANT', 'LABORATORY_STAFF', 'SUPER_ADMIN'] },
 { key: 'subscription', href: '/dashboard/subscription', icon: CreditCard, roles: ['CLINIC_OWNER', 'ACCOUNTANT', 'SUPER_ADMIN'] },
 { key: 'settings', href: '/dashboard/settings', icon: Settings, roles: ['CLINIC_OWNER', 'DOCTOR', 'NURSE', 'RECEPTIONIST', 'ACCOUNTANT', 'LABORATORY_STAFF', 'SUPER_ADMIN', 'PATIENT'] },
 ];

 const visibleNavItems = NAV_ITEMS.filter((item) =>
 !user?.role || item.roles.includes(user.role)
 );

 return (
 <>
 <button
 onClick={() => setOpen(true)}
 className="relative flex h-9 w-full items-center justify-start rounded-[0.5rem] bg-slate-50 px-3 text-sm font-medium text-slate-500 dark:border dark:border-white/10 ring-offset-white transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950 focus-visible:ring-offset-2 dark:bg-slate-900 dark:text-slate-50 sm:pr-12 md:w-40 lg:w-64"
 >
 <Search className="mr-2 h-4 w-4 shrink-0" />
 <span className="inline-flex">
 {t('common.search', 'Search...')}
 </span>
 <kbd className="pointer-events-none absolute right-[0.3rem] top-[0.3rem] hidden h-5 select-none items-center gap-1 rounded border bg-slate-100 px-1.5 font-mono text-[10px] font-medium opacity-100 sm:flex">
 <span className="text-xs">⌘</span>K
 </kbd>
 </button>
 <Command.Dialog
 open={open}
 onOpenChange={setOpen}
 label="Global Search"
 className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[10vh]"
 >
 <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm" onClick={() => setOpen(false)} />
 <Command className="relative w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
 <div className="flex items-center border-b border-slate-200 px-3 dark:border-slate-700">
 <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
 <Command.Input
 placeholder={t('common.search_placeholder', 'Type a command or search...')}
 className="flex h-12 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-slate-500 disabled:cursor-not-allowed dark:placeholder:text-slate-500"
 />
 </div>
 <Command.List className="max-h-[300px] overflow-y-auto overflow-x-hidden p-2">
 <Command.Empty className="py-6 text-center text-sm">
 {t('common.no_results', 'No results found.')}
 </Command.Empty>
 
 <Command.Group heading={t('common.navigation', 'Navigation')} className="px-2 text-xs font-medium text-slate-500">
 {visibleNavItems.map((item) => (
 <Command.Item
 key={item.key}
 onSelect={() => runCommand(() => router.push(item.href))}
 className="relative flex min-h-10 cursor-default select-none items-center rounded-md px-2 py-2 text-sm outline-none aria-selected:bg-slate-100 aria-selected:text-slate-900 dark:aria-selected:bg-slate-800 dark:aria-selected:text-slate-50"
 >
 <item.icon className="mr-2 h-4 w-4" />
 <span>{t(`nav.${item.key}`)}</span>
 </Command.Item>
 ))}
 </Command.Group>

 <Command.Separator className="-mx-2 my-1 h-px bg-slate-200 dark:bg-slate-700" />

 <Command.Group heading={t('common.quick_actions', 'Quick Actions')} className="px-2 text-xs font-medium text-slate-500">
 <Command.Item
 onSelect={() => runCommand(() => router.push('/dashboard/patients/new'))}
 className="relative flex min-h-10 cursor-default select-none items-center rounded-md px-2 py-2 text-sm outline-none aria-selected:bg-slate-100 aria-selected:text-slate-900 dark:aria-selected:bg-slate-800 dark:aria-selected:text-slate-50"
 >
 <Plus className="mr-2 h-4 w-4" />
 <span>{t('patients.new_patient', 'New Patient')}</span>
 </Command.Item>
 <Command.Item
 onSelect={() => runCommand(() => router.push('/dashboard/appointments/new'))}
 className="relative flex min-h-10 cursor-default select-none items-center rounded-md px-2 py-2 text-sm outline-none aria-selected:bg-slate-100 aria-selected:text-slate-900 dark:aria-selected:bg-slate-800 dark:aria-selected:text-slate-50"
 >
 <Plus className="mr-2 h-4 w-4" />
 <span>{t('calendar.new_appointment', 'New Appointment')}</span>
 </Command.Item>
 </Command.Group>
 </Command.List>
 </Command>
 </Command.Dialog>
 </>
 );
}
