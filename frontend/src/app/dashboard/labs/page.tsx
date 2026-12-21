'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { toast } from '@/store/use-toast-store';
import { AlertCircle, Loader2, FlaskConical, Plus, X, Trash2, Eye } from 'lucide-react';
import Breadcrumbs from '@/components/ui/breadcrumbs';
import { useSessionStore } from '@/store/use-session-store';

const STATUS_STYLES: Record<string, string> = {
 ORDERED: 'bg-sky-50 text-sky-700 border border-sky-200',
 SAMPLE_COLLECTED: 'bg-amber-50 text-amber-700 border border-amber-200',
 PROCESSING: 'bg-orange-50 text-orange-700 border border-orange-200',
 COMPLETED: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
 CANCELLED: 'bg-red-50 text-red-700 border border-red-200',
};

export default function LabsPage() {
 const router = useRouter();
 const { t, i18n } = useTranslation();
 const sessionRole = useSessionStore((state) => state.user?.role);
 const permissions = useSessionStore((state) => state.user?.permissions) ?? [];
 const canOrder = permissions.includes('labs.order');
 const lang = i18n.language?.startsWith('sq') ? 'sq' : 'en';
 const [orders, setOrders] = useState<any[]>([]);
 const [patients, setPatients] = useState<any[]>([]);
 const [doctors, setDoctors] = useState<any[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState('');
 const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [selectedPatient, setSelectedPatient] = useState('');
 const [selectedDoctor, setSelectedDoctor] = useState('');
 const [notes, setNotes] = useState('');
 const [tests, setTests] = useState<string[]>(['']);

 async function loadOrders() {
 try {
 setLoading(true);
 setError('');
 const res = await apiClient.get('/labs/orders');
 setOrders(res.data?.data || res.data || []);
 } catch (err: any) {
 setError(err.response?.data?.message || t('labs.failed_load'));
 } finally {
 setLoading(false);
 }
 }

 async function loadPatientsAndDoctors() {
 try {
 const [pRes, uRes] = await Promise.all([
 apiClient.get('/patients'),
 apiClient.get('/users'),
 ]);
 setPatients(pRes.data?.data || pRes.data || []);
 setDoctors((uRes.data?.data || uRes.data || []).filter((u: any) => u.role === 'DOCTOR' || u.role === 'CLINIC_OWNER'));
 } catch {
 // silently fail
 }
 }

 useEffect(() => {
 loadOrders();
 // Patients can only see their own orders and cannot create or delete them.
  if (canOrder) loadPatientsAndDoctors();
 }, [lang, sessionRole]);

 const handleAddTest = () => {
 setTests([...tests, '']);
 };

 const handleRemoveTest = (idx: number) => {
 setTests(tests.filter((_, i) => i !== idx));
 };

 const handleTestChange = (idx: number, value: string) => {
 const newTests = [...tests];
 newTests[idx] = value;
 setTests(newTests);
 };

  const handleDelete = async (id: string) => {
    try {
      await apiClient.delete(`/labs/orders/${id}`);
      setDeleteConfirm(null);
      loadOrders();
      toast.success(t('labs.delete_success'));
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('labs.delete_failed'));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
 e.preventDefault();
 if (!selectedPatient || !selectedDoctor) {
 toast.error(t('labs.select_patient_doctor_error'));
 return;
 }
 const validTests = tests.filter((t) => t.trim());
 if (validTests.length === 0) {
 toast.error(t('labs.add_at_least_one_test_error'));
 return;
 }

 try {
 setSubmitting(true);
 await apiClient.post('/labs/orders', {
 patient_id: selectedPatient,
 doctor_id: selectedDoctor,
 notes: notes || undefined,
 tests: validTests,
 });
 toast.success(t('labs.create_success'), t('labs.create_success_title'));
 setIsModalOpen(false);
 setSelectedPatient('');
 setSelectedDoctor('');
 setNotes('');
 setTests(['']);
 loadOrders();
 } catch (err: any) {
 toast.error(err.response?.data?.message || t('labs.create_failed'));
 } finally {
 setSubmitting(false);
 }
 };

 return (
 <div className="space-y-6">
 <Breadcrumbs items={[{label: 'Labs'}]} />
 <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
 <div>
 <h1 className="text-2xl font-bold text-slate-900 ">
 {t('labs.title')}
 </h1>
 <p className="text-sm text-slate-500 mt-1">
 {t('labs.subtitle')}
 </p>
 </div>
  {canOrder && (
  <Link
  href="/dashboard/labs/new"
  className="flex items-center gap-2 bg-gradient-to-r from-sky-500 to-teal-500 text-white px-4 py-2.5 rounded-xl text-sm font-semibold shadow-lg shadow-indigo-500 hover:shadow-indigo-500 transition-all duration-300"
 >
  <Plus className="w-4 h-4" />
  {t('labs.new_order')}
  </Link>
  )}
 </div>

 {error && (
 <div className="flex items-center gap-2 rounded-xl border border-red-500 bg-red-50 p-4 text-sm text-red-600">
 <AlertCircle className="h-4 w-4" />
 {error}
 </div>
 )}

 {loading ? (
 <div className="flex h-64 items-center justify-center">
 <Loader2 className="h-8 w-8 animate-spin text-sky-600" />
 </div>
 ) : orders.length === 0 ? (
 <div className="rounded-2xl border border-slate-200/60 bg-white p-12 text-center text-sm text-slate-400 shadow-sm ">
 {t('labs.no_orders')}
 </div>
 ) : (
 <div className="overflow-x-auto rounded-2xl border border-slate-200/60 bg-white shadow-sm ">
 <table className="w-full text-sm">
 <thead className="bg-slate-50 text-left text-[10px] uppercase tracking-wider text-slate-500">
 <tr>
 <th className="px-5 py-3">{t('labs.patient')}</th>
 <th className="px-5 py-3">{t('labs.doctor')}</th>
 <th className="px-5 py-3">{t('labs.tests')}</th>
 <th className="px-5 py-3">{t('labs.date')}</th>
            <th className="px-5 py-3">{t('labs.status')}</th>
            <th className="px-5 py-3 w-10" />
          </tr>
 </thead>
 <tbody className="divide-y divide-slate-100">
 {orders.map((order) => (
 <tr key={order.id} className="hover:bg-slate-50/60 cursor-pointer transition-colors" onClick={() => router.push(`/dashboard/labs/${order.id}`)}>
 <td className="px-5 py-4 font-medium text-slate-900 ">{order.patient?.full_name}</td>
 <td className="px-5 py-4 text-slate-500">
 Dr. {order.ordered_by?.first_name} {order.ordered_by?.last_name}
 </td>
 <td className="px-5 py-4 text-slate-500">
 <span className="inline-flex items-center gap-1">
 <FlaskConical className="h-3.5 w-3.5" />
 {order.results?.length || 0}
 </span>
 </td>
 <td className="px-5 py-4 text-slate-500">
 {order.created_at ? new Date(order.created_at).toLocaleDateString(lang === 'sq' ? 'sq-AL' : 'en-US') : '-'}
 </td>
           <td className="px-5 py-4">
             <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ${STATUS_STYLES[order.status] || STATUS_STYLES.ORDERED}`}>
               {order.status ? t(`status.${order.status}`) : '-'}
             </span>
           </td>
           <td className="px-5 py-4">
             <div className="flex items-center gap-1">
                 <button
                  onClick={(e) => { e.stopPropagation(); router.push(`/dashboard/labs/${order.id}`); }}
                 className="p-1.5 rounded-lg hover:bg-sky-50 text-sky-500 hover:text-sky-600 transition-colors"
                 title="View Results"
               >
                  <Eye className="w-4 h-4" />
                </button>
                {canOrder && (
                <button
                 onClick={(e) => { e.stopPropagation(); setDeleteConfirm(order.id); }}
                 className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors"
                 title={t('labs.delete_order_title')}
               >
                  <Trash2 className="w-4 h-4" />
                </button>
                )}
             </div>
           </td>
         </tr>
 ))}
 </tbody>
 </table>
 </div>
 )}

 {/* Create Lab Order Modal */}
 {isModalOpen && (
 <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black backdrop-blur-sm overflow-y-auto">
 <div className="bg-white rounded-3xl border border-slate-200 w-full max-w-xl shadow-2xl">
 <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 ">
 <h2 className="text-lg font-bold text-slate-900 ">{t('labs.new_order')}</h2>
 <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors">
 <X className="w-5 h-5" />
 </button>
 </div>

 <form onSubmit={handleSubmit} className="p-6 space-y-4">
 <div className="space-y-1.5">
 <label className="text-xs font-semibold text-slate-500">{t('labs.patient_label')}</label>
 <select
 required
 value={selectedPatient}
 onChange={(e) => setSelectedPatient(e.target.value)}
 className="w-full rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
 >
 <option value="">{t('labs.select_patient')}</option>
 {patients.map((p) => (
 <option key={p.id} value={p.id}>{p.full_name} ({p.national_id || p.phone || t('labs.no_id')})</option>
 ))}
 </select>
 </div>

 <div className="space-y-1.5">
 <label className="text-xs font-semibold text-slate-500">{t('labs.ordering_doctor_label')}</label>
 <select
 required
 value={selectedDoctor}
 onChange={(e) => setSelectedDoctor(e.target.value)}
 className="w-full rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
 >
 <option value="">{t('labs.select_doctor')}</option>
 {doctors.map((d) => (
 <option key={d.id} value={d.id}>Dr. {d.first_name} {d.last_name}</option>
 ))}
 </select>
 </div>

 <div className="space-y-1.5">
 <label className="text-xs font-semibold text-slate-500">{t('labs.notes_label')}</label>
 <textarea
 value={notes}
 onChange={(e) => setNotes(e.target.value)}
 rows={2}
 className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none"
 />
 </div>

 <div className="space-y-3">
 <div className="flex items-center justify-between">
 <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('labs.tests_label')}</h3>
 <button
 type="button"
 onClick={handleAddTest}
 className="flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-500"
 >
 <Plus className="w-3.5 h-3.5" />
 {t('labs.add_test')}
 </button>
 </div>
 {tests.map((test, idx) => (
 <div key={idx} className="flex items-center gap-2">
 <input
 type="text"
 placeholder={t('labs.test_name_placeholder')}
 value={test}
 onChange={(e) => handleTestChange(idx, e.target.value)}
 className="flex-1 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
 />
 {tests.length > 1 && (
 <button type="button" onClick={() => handleRemoveTest(idx)} className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 text-red-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
 <Trash2 className="w-4 h-4" />
 </button>
 )}
 </div>
 ))}
 </div>

 <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 ">
 <button
 type="button"
 onClick={() => setIsModalOpen(false)}
 className="px-5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
 >
 {t('labs.cancel')}
 </button>
 <button
 type="submit"
 disabled={submitting}
 className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 text-white text-sm font-semibold disabled:opacity-50 transition-all shadow-md"
 >
 {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
 {t('labs.create_order')}
 </button>
 </div>
 </form>
 </div>
 </div>
      )}

      {/* Delete Confirmation */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 w-full max-w-sm shadow-xl">
            <h3 className="text-lg font-bold text-slate-900 mb-2">{t('labs.delete_title')}</h3>
            <p className="text-sm text-slate-600 mb-6">{t('labs.delete_confirm')}</p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setDeleteConfirm(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors">
                {t('common.cancel')}
              </button>
              <button onClick={() => handleDelete(deleteConfirm)} className="px-4 py-2 rounded-xl bg-red-500 text-white text-sm font-semibold hover:bg-red-600 transition-colors">
                {t('common.delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
