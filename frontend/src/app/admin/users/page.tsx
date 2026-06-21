'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Users, Loader2, Search, Plus, Pencil, ChevronLeft, ChevronRight } from 'lucide-react';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import adminApiClient from '@/lib/admin-api-client';
import { toast } from '@/store/use-toast-store';

interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  is_active: boolean;
  tenant_id: string;
  created_at: string;
}

const PAGE_SIZE = 20;

export default function AdminUsersPage() {
  const { t } = useTranslation();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [userToToggle, setUserToToggle] = useState<User | null>(null);
  const [updatingUser, setUpdatingUser] = useState(false);

  const loadUsers = async (q?: string) => {
    setLoading(true);
    try {
      const res = await adminApiClient.get('/admin/users', { params: q ? { q } : {} });
      setUsers(res.data);
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    loadUsers(query);
  };

  const totalPages = Math.ceil(users.length / PAGE_SIZE);
  const paginatedUsers = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return users.slice(start, start + PAGE_SIZE);
  }, [users, page]);

  const toggleActive = async () => {
    if (!userToToggle) return;
    const { id, is_active: current } = userToToggle;
    setUpdatingUser(true);
    try {
      await adminApiClient.patch(`/admin/users/${id}`, { is_active: !current });
      setUsers((prev) => prev.map((user) => (user.id === id ? { ...user, is_active: !current } : user)));
      toast.success(current ? t('admin.users.user_disabled') : t('admin.users.user_enabled'));
      setUserToToggle(null);
    } catch {
      toast.error(current ? t('admin.users.failed_disable') : t('admin.users.failed_enable'));
    } finally {
      setUpdatingUser(false);
    }
  };

  return (
    <div>
      <ConfirmDialog
        isOpen={Boolean(userToToggle)}
        onClose={() => setUserToToggle(null)}
        onConfirm={toggleActive}
        title={userToToggle?.is_active ? t('admin.users.disable', 'Disable user') : t('admin.users.enable', 'Enable user')}
        message={`${userToToggle?.is_active ? t('admin.users.confirm_disable') : t('admin.users.confirm_enable')} "${userToToggle ? `${userToToggle.first_name} ${userToToggle.last_name}` : ''}" (${userToToggle?.email ?? ''})?\n\n${userToToggle?.is_active ? t('admin.users.will_lose_access') : t('admin.users.will_regain_access')}`}
        confirmLabel={userToToggle?.is_active ? t('admin.users.disable', 'Disable') : t('admin.users.enable', 'Enable')}
        cancelLabel={t('common.cancel', 'Cancel')}
        variant={userToToggle?.is_active ? 'danger' : 'warning'}
        loading={updatingUser}
      />
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold text-white">{t('admin.users.users')}</h1>
        <div className="flex items-center gap-3">
          <Link
            href="/admin/users/new"
            className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-600 transition"
          >
            <Plus className="h-4 w-4" /> {t('admin.users.create')}
          </Link>
          <form onSubmit={handleSearch} className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('admin.users.search_users')}
                className="pl-9 pr-3 py-2 rounded-lg border border-slate-700 bg-slate-800 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-2 rounded-lg bg-sky-500 text-white text-sm font-medium hover:bg-sky-600 transition"
            >
              {t('admin.users.search')}
            </button>
          </form>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 text-sky-400 animate-spin" />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-900 text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">{t('admin.users.name')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.users.email')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.users.role')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.users.tenant_id')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.users.status')}</th>
                  <th className="px-4 py-3 font-medium">{t('admin.users.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 bg-slate-950">
                {paginatedUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-slate-900/50 transition">
                    <td className="px-4 py-3 text-white font-medium">
                      <div className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-slate-500" />
                        {user.first_name} {user.last_name}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-300 truncate max-w-[200px]">{user.email}</td>
                    <td className="px-4 py-3 text-slate-300 truncate max-w-[200px]">{user.role}</td>
                    <td className="px-4 py-3 text-slate-400 font-mono text-xs">{user.tenant_id}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                          user.is_active
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : 'bg-red-500/10 text-red-400'
                        }`}
                      >
                        {user.is_active ? t('admin.users.active') : t('admin.users.inactive')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Link
                          href={`/admin/users/${user.id}/edit`}
                          className="flex items-center gap-1 text-xs font-medium text-slate-300 hover:text-white transition"
                        >
                          <Pencil className="h-3.5 w-3.5" /> {t('admin.users.edit')}
                        </Link>
                        <button
                          onClick={() => setUserToToggle(user)}
                          className="text-xs font-medium text-sky-400 hover:text-sky-300 transition"
                        >
                          {user.is_active ? t('admin.users.disable') : t('admin.users.enable')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {users.length === 0 && (
              <div className="px-4 py-10 text-center text-slate-500 text-sm">{t('admin.users.no_users_found')}</div>
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-4 px-1">
              <p className="text-sm text-slate-400">
                {t('admin.users.showing')} {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, users.length)} {t('admin.users.of')} {users.length}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700 transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-4 w-4" /> {t('admin.users.prev')}
                </button>
                <span className="text-sm text-slate-400">
                  {t('admin.users.page')} {page} {t('admin.users.of')} {totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700 transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {t('admin.users.next')} <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
