'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { AlertCircle, ClipboardList, FileText, FlaskConical, Loader2, Receipt, ShieldCheck, Users } from 'lucide-react';
import Breadcrumbs from '@/components/ui/breadcrumbs';
import { AlertBanner, MetricCard, PageHeader, PageShell } from '@/components/dashboard/pro-shell';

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
 <PageShell>
 <Breadcrumbs items={[{label: 'Reports'}]} />
 <PageHeader
 title={t('reports.title')}
 description={t('reports.subtitle')}
 eyebrow={t('reports.executive_overview', 'Executive overview')}
 />

 {error && (
 <AlertBanner>
 <span className="inline-flex items-center gap-2"><AlertCircle className="h-4 w-4" />{error}</span>
 </AlertBanner>
 )}

 {report && (
 <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
 {cards.map((card, index) => {
 const value = report[card.key] ?? 0;
 const tones = ['sky', 'emerald', 'amber', 'violet'] as const;
 return (
 <MetricCard
 key={card.key}
 label={t(card.labelKey)}
 value={card.money ? `Lek ${Number(value).toLocaleString()}` : Number(value).toLocaleString()}
 icon={card.icon}
 tone={tones[index % tones.length]}
 />
 );
 })}
 </div>
 )}
 </PageShell>
 );
}
