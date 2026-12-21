'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { toast } from '@/store/use-toast-store';
import { Users, Plus, Loader2, X, AlertCircle, ShieldCheck, Trash2, Mail, Phone, Pencil, UserCheck, UserX } from 'lucide-react';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import Breadcrumbs from '@/components/ui/breadcrumbs';
import { useSessionStore } from '@/store/use-session-store';

const ROLE_KEYS = ['SUPER_ADMIN', 'CLINIC_OWNER', 'DOCTOR', 'NURSE', 'RECEPTIONIST', 'LABORATORY_STAFF', 'ACCOUNTANT', 'PATIENT'] as const;

const ROLE_COLORS: Record<string, string> = {
  SUPER_ADMIN: 'bg-purple-500 text-purple-600',
  CLINIC_OWNER: 'bg-sky-500 text-sky-600',
  DOCTOR: 'bg-emerald-500 text-emerald-600',
  NURSE: 'bg-sky-500 text-sky-600',
  RECEPTIONIST: 'bg-amber-500 text-amber-600',
  LABORATORY_STAFF: 'bg-orange-500 text-orange-600',
  ACCOUNTANT: 'bg-pink-500 text-pink-600',
  PATIENT: 'bg-slate-500 text-slate-600',
};

export default function UsersPage() {
  const { t } = useTranslation();
  const { user: actor } = useSessionStore();
  // Owner can staff doctor/nurse/reception/lab/accountant. Only a super-admin
  // can create owners/super-admins. PATIENT accounts are created from the
  // patient record (portal access), never from the staff list.
  const assignableRoles = ROLE_KEYS.filter((key) => {
    if (key === 'PATIENT') return false;
    if ((key === 'SUPER_ADMIN' || key === 'CLINIC_OWNER') && actor?.role !== 'SUPER_ADMIN') return false;
    return true;
  });
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    first_name: '',
    last_name: '',
    phone: '',
    role: 'DOCTOR',
    password: '',
  });

  // Edit modal states
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editUser, setEditUser] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({ first_name: '', last_name: '', phone: '', role: 'DOCTOR', password: '', is_active: true });
  const [editSubmitting, setEditSubmitting] = useState(false);
  const editRoleLocked = Boolean(editUser && !assignableRoles.includes(editUser.role));

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<(() => void) | null>(null);
  const [confirmTitle, setConfirmTitle] = useState('');
  const [confirmMessage, setConfirmMessage] = useState('');

  async function fetchUsers() {
    try {
      setLoading(true);
      const res = await apiClient.get('/users');
      setUsers(res.data?.data || res.data || []);
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('users.failed_load'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await apiClient.post('/users', formData);
      toast.success(t('users.create_success'));
      setIsModalOpen(false);
      setFormData({ email: '', first_name: '', last_name: '', phone: '', role: 'DOCTOR', password: '' });
      fetchUsers();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('users.create_failed'));
    } finally {
      setSubmitting(false);
    }
  };

  const openEdit = (user: any) => {
    setEditUser(user);
    setEditForm({
      first_name: user.first_name || '',
      last_name: user.last_name || '',
      phone: user.phone || '',
      role: user.role || 'DOCTOR',
      password: '',
      is_active: user.is_active ?? true,
    });
    setIsEditOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    try {
      setEditSubmitting(true);
      const payload: any = {
        first_name: editForm.first_name,
        last_name: editForm.last_name,
        phone: editForm.phone || undefined,
        is_active: editForm.is_active,
      };
      if (!editRoleLocked) payload.role = editForm.role;
      if (editForm.password) payload.password = editForm.password;
      await apiClient.patch(`/users/${editUser.id}`, payload);
      toast.success(t('users.update_success'));
      setIsEditOpen(false);
      fetchUsers();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('users.update_failed'));
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleToggleActive = async (user: any) => {
    try {
      await apiClient.patch(`/users/${user.id}`, { is_active: !user.is_active });
      toast.success(user.is_active ? t('users.deactivated') : t('users.activated'));
      fetchUsers();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('users.toggle_failed'));
    }
  };

  const handleDelete = async (id: string) => {
    setConfirmTitle(t('users.delete_user'));
    setConfirmMessage(t('users.delete_confirm'));
    setConfirmAction(() => async () => {
      try {
        await apiClient.delete(`/users/${id}`);
        toast.success(t('users.delete_success'));
        fetchUsers();
      } catch (err: any) {
        toast.error(err.response?.data?.message || t('users.delete_failed'));
      }
    });
    setConfirmOpen(true);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <Breadcrumbs items={[{ label: t('users.title') }]} />

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-sky-500" />
            {t('users.title')}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {t('users.subtitle')}
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 bg-gradient-to-r from-sky-500 to-teal-500 text-white px-4 py-2.5 rounded-xl text-sm font-semibold shadow-lg hover:shadow-indigo-500 transition-all duration-300"
        >
          <Plus className="w-4 h-4" />
          {t('users.add_staff')}
        </button>
      </div>

      {/* Users List */}
      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="w-8 h-8 text-sky-600 animate-spin" />
        </div>
      ) : users.length === 0 ? (
        <div className="bg-white border border-slate-200/60 rounded-2xl p-12 text-center text-slate-400 shadow-sm">
          <Users className="w-12 h-12 mx-auto mb-4 text-slate-300" />
          <p className="text-sm font-medium">{t('users.no_staff_found')}</p>
          <p className="text-xs text-slate-500 mt-1">{t('users.add_first_member')}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200/60 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase border-b border-slate-200/60">
                <tr>
                  <th className="px-6 py-3.5">{t('users.th_name')}</th>
                  <th className="px-6 py-3.5">{t('users.th_email')}</th>
                  <th className="px-6 py-3.5">{t('users.th_role')}</th>
                  <th className="px-6 py-3.5">{t('users.th_phone')}</th>
                  <th className="px-6 py-3.5">{t('users.th_status')}</th>
                  <th className="px-6 py-3.5 text-right">{t('users.th_actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((user) => (
                  <tr key={user.id} className="hover:bg-slate-50">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-sky-500 flex items-center justify-center text-white font-bold text-xs">
                          {user.first_name?.[0]}{user.last_name?.[0]}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">
                            {user.first_name} {user.last_name}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 text-slate-600">
                        <Mail className="w-3.5 h-3.5" />
                        <span className="text-xs">{user.email}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${ROLE_COLORS[user.role] || 'bg-slate-500 text-slate-600'}`}>
                        <ShieldCheck className="w-3 h-3" />
                        {String(t(`users.roles.${user.role}`, user.role))}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 text-slate-600">
                        <Phone className="w-3.5 h-3.5" />
                        <span className="text-xs">{user.phone || '-'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        user.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                      }`}>
                        {user.is_active ? t('users.active') : t('users.inactive')}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-1">
                        {(actor?.role === 'SUPER_ADMIN' || (user.role !== 'SUPER_ADMIN' && user.role !== 'CLINIC_OWNER')) && (
                        <button
                          onClick={() => openEdit(user)}
                          className="p-2 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-colors"
                          title={t('users.edit_user')}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        )}
                        {(actor?.role === 'SUPER_ADMIN' || (user.role !== 'SUPER_ADMIN' && user.role !== 'CLINIC_OWNER')) && (
                        <button
                          onClick={() => handleToggleActive(user)}
                          className={`p-2 rounded-lg transition-colors ${
                            user.is_active
                              ? 'text-slate-400 hover:text-amber-600 hover:bg-amber-50'
                              : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'
                          }`}
                          title={user.is_active ? t('users.deactivate') : t('users.activate')}
                        >
                          {user.is_active ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                        </button>
                        )}
                        {(actor?.role === 'SUPER_ADMIN' || (user.role !== 'SUPER_ADMIN' && user.role !== 'CLINIC_OWNER')) && user.role !== 'PATIENT' && (
                        <button
                          onClick={() => handleDelete(user.id)}
                          className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                          title={t('users.delete_user')}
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
        </div>
      )}

      {/* Add User Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-3xl border border-slate-200 w-full max-w-xl shadow-2xl">
            <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">{t('users.add_staff_member')}</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-500">{t('users.first_name')}</label>
                  <input
                    type="text"
                    required
                    value={formData.first_name}
                    onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-500">{t('users.last_name')}</label>
                  <input
                    type="text"
                    required
                    value={formData.last_name}
                    onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500">{t('users.email')}</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500">{t('users.phone')}</label>
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+355..."
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500">{t('users.role')}</label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {assignableRoles.map((key) => (
                    <option key={key} value={key}>{t(`users.roles.${key}`, key)}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500">{t('users.temp_password')}</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <p className="text-[10px] text-slate-400">{t('users.password_hint')}</p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 text-white text-sm font-semibold disabled:opacity-50 transition-all shadow-md"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {t('users.add_staff')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {isEditOpen && editUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-3xl border border-slate-200 w-full max-w-xl shadow-2xl">
            <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">
                {t('users.edit_staff')}
              </h2>
              <button onClick={() => setIsEditOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="p-6 space-y-4">
              <p className="text-sm text-slate-500">
                {t('users.editing')}: <strong>{editUser.email}</strong>
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-500">{t('users.first_name')}</label>
                  <input
                    type="text"
                    required
                    value={editForm.first_name}
                    onChange={(e) => setEditForm({ ...editForm, first_name: e.target.value })}
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-500">{t('users.last_name')}</label>
                  <input
                    type="text"
                    required
                    value={editForm.last_name}
                    onChange={(e) => setEditForm({ ...editForm, last_name: e.target.value })}
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500">{t('users.phone')}</label>
                <input
                  type="text"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500">{t('users.role')}</label>
                <select
                  value={editForm.role}
                  onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                  disabled={editRoleLocked}
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {editRoleLocked && (
                    <option value={editForm.role}>{t(`users.roles.${editForm.role}`, editForm.role)} (locked)</option>
                  )}
                  {assignableRoles.map((key) => (
                    <option key={key} value={key}>{t(`users.roles.${key}`, key)}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="edit-active"
                  checked={editForm.is_active}
                  onChange={(e) => setEditForm({ ...editForm, is_active: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <label htmlFor="edit-active" className="text-sm text-slate-700 font-medium">
                  {t('users.active_account')}
                </label>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500">
                  {t('users.new_password')}
                </label>
                <input
                  type="password"
                  minLength={8}
                  value={editForm.password}
                  onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEditOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 text-white text-sm font-semibold disabled:opacity-50 transition-all shadow-md"
                >
                  {editSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {t('users.save_changes')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          confirmAction?.();
          setConfirmOpen(false);
        }}
        title={confirmTitle}
        message={confirmMessage}
      />
    </div>
  );
}
