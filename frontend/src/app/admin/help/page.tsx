'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Loader2, HelpCircle, Plus, Pencil, Trash2, CheckCircle2, XCircle } from 'lucide-react';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import adminApiClient from '@/lib/admin-api-client';
import { toast } from '@/store/use-toast-store';

interface HelpArticle {
  id: string;
  title: string;
  slug: string;
  content: string;
  category: string;
  excerpt: string | null;
  icon: string | null;
  order_index: number;
  published: boolean;
  created_at: string;
  updated_at: string;
}

export default function AdminHelpPage() {
  const { t } = useTranslation();
  const [articles, setArticles] = useState<HelpArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [articleToDelete, setArticleToDelete] = useState<HelpArticle | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadArticles = async () => {
    setLoading(true);
    try {
      const res = await adminApiClient.get('/admin/help');
      setArticles(res.data || []);
    } catch {
      setArticles([]);
      toast.error(t('admin.help.failed_load'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadArticles();
  }, []);

  const handleTogglePublish = async (article: HelpArticle) => {
    try {
      await adminApiClient.patch(`/admin/help/${article.id}`, {
        published: !article.published,
      });
      toast.success(article.published ? t('admin.help.unpublished') : t('admin.help.published'));
      loadArticles();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('admin.help.failed_toggle'));
    }
  };

  const handleDelete = async () => {
    if (!articleToDelete) return;
    setDeleting(true);
    try {
      await adminApiClient.delete(`/admin/help/${articleToDelete.id}`);
      toast.success(t('admin.help.deleted'));
      setArticleToDelete(null);
      loadArticles();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('admin.help.failed_delete'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <ConfirmDialog
        isOpen={Boolean(articleToDelete)}
        onClose={() => setArticleToDelete(null)}
        onConfirm={handleDelete}
        title={t('admin.help.delete_article', 'Delete article')}
        message={`${t('admin.help.delete_confirm')} "${articleToDelete?.title ?? ''}"`}
        confirmLabel={t('admin.help.delete', 'Delete')}
        cancelLabel={t('common.cancel', 'Cancel')}
        variant="warning"
        loading={deleting}
      />
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">{t('admin.help.title', 'Help Articles')}</h1>
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-400">{articles.length} {t('admin.help.total')}</span>
          <Link
            href="/admin/help/new"
            className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-600 transition"
          >
            <Plus className="h-4 w-4" /> {t('admin.help.create', 'New Article')}
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 text-sky-400 animate-spin" />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-900 text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">{t('admin.help.article_title', 'Title')}</th>
                <th className="px-4 py-3 font-medium">{t('admin.help.category', 'Category')}</th>
                <th className="px-4 py-3 font-medium">{t('admin.help.order', 'Order')}</th>
                <th className="px-4 py-3 font-medium">{t('admin.blog.status', 'Status')}</th>
                <th className="px-4 py-3 font-medium">{t('admin.plans.actions', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 bg-slate-950">
              {articles.map((article) => (
                <tr key={article.id} className="hover:bg-slate-900/50 transition">
                  <td className="px-4 py-3 text-white font-medium">
                    <div className="flex items-center gap-2">
                      <HelpCircle className="h-4 w-4 text-slate-500" />
                      <div>
                        <div>{article.title}</div>
                        {article.excerpt && (
                          <div className="text-xs text-slate-500 truncate max-w-[300px] mt-0.5">
                            {article.excerpt}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-300">
                    <div className="flex items-center gap-1.5">
                      {article.icon && (
                        <span className="text-xs text-slate-500">{article.icon}</span>
                      )}
                      {article.category}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-400">{article.order_index}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => handleTogglePublish(article)}
                      className={`inline-flex items-center gap-1 text-xs font-medium cursor-pointer ${
                        article.published
                          ? 'text-emerald-400 hover:text-emerald-300'
                          : 'text-slate-500 hover:text-slate-400'
                      } transition`}
                    >
                      {article.published ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> {t('admin.blog.published')}
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3.5 w-3.5" /> {t('admin.blog.draft')}
                        </>
                      )}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Link
                        href={`/admin/help/${article.id}/edit`}
                        className="flex items-center gap-1 text-xs font-medium text-slate-300 hover:text-white transition"
                      >
                        <Pencil className="h-3.5 w-3.5" /> {t('admin.plans.edit', 'Edit')}
                      </Link>
                      <button
                        onClick={() => setArticleToDelete(article)}
                        className="flex items-center gap-1 text-xs font-medium text-red-400 hover:text-red-300 transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> {t('admin.help.delete', 'Delete')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {articles.length === 0 && (
            <div className="px-4 py-10 text-center text-slate-500 text-sm">
              {t('admin.help.no_articles')}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
