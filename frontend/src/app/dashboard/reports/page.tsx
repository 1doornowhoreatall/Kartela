'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { AlertCircle, ClipboardList, FileText, FlaskConical, Loader2, Receipt, ShieldCheck, Users } from 'lucide-react';
import Breadcrumbs from '@/components/ui/breadcrumbs';

export default function ReportsPage() {
 const { t } = useTranslation();
 const [report, setReport] = useState<any>(null);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState('');

 useEffect(() => {
 async function loadReport() {
 try {
 setLoading(true);
 setError('');
 const res = await apiClient.get('/reports/clinic');
 setReport(res.data);
 } catch (err: any) {
 setError(err.response?.data?.message || t('reports.failed_load'));
 } finally {
 setLoading(false);
 }
 }
 loadReport();
 }, []);

 const cards = [
 { key: 'total_patients', labelKey: 'reports.total_patients', icon: Users },
 { key: 'invoices_created', labelKey: 'reports.invoices_month', icon: Receipt },
 { key: 'paid_revenue', labelKey: 'reports.paid_revenue', icon: FileText, money: true },
 { key: 'open_revenue', labelKey: 'reports.open_revenue', icon: ClipboardList, money: true },
 { key: 'prescriptions_created', labelKey: 'reports.prescriptions_count', icon: FileText },
 { key: 'lab_orders_created', labelKey: 'reports.lab_orders_count', icon: FlaskConical },
 { key: 'audit_events', labelKey: 'reports.audit_events', icon: ShieldCheck },
 ];

 if (loading) {
 return (
 <div className="flex h-64 items-center justify-center">
 <Loader2 className="h-8 w-8 animate-spin text-sky-600" />
 </div>
 );
 }

 return (
 <div className="space-y-6">
 <Breadcrumbs items={[{label: 'Reports'}]} />
 <div>
 <h1 className="text-2xl font-bold text-slate-900 dark:text-white ">{t('reports.title')}</h1>
 <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{t('reports.subtitle')}</p>
 </div>

 {error && (
 <div className="flex items-center gap-2 rounded-xl border border-red-500 bg-red-50 p-4 text-sm text-red-600">
 <AlertCircle className="h-4 w-4" />
 {error}
 </div>
 )}

 {report && (
 <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
 {cards.map((card) => {
 const Icon = card.icon;
 const value = report[card.key] ?? 0;
 return (
 <div key={card.key} className="rounded-2xl border border-slate-200/60 bg-white dark:bg-slate-900 p-5 shadow-sm ">
 <div className="flex items-start justify-between gap-3">
 <div>
 <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">{t(card.labelKey)}</p>
 <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white ">
 {card.money ? `Lek ${Number(value).toLocaleString()}` : Number(value).toLocaleString()}
 </p>
 </div>
 <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500 text-sky-600">
 <Icon className="h-5 w-5" />
 </div>
 </div>
 </div>
 );
 })}
 </div>
 )}
 </div>
 );
}
