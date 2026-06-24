'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Loader2, HelpCircle } from 'lucide-react';
import adminApiClient from '@/lib/admin-api-client';
import { toast } from '@/store/use-toast-store';

export default function AdminEditHelpPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    slug: '',
    content: '',
    category: '',
    excerpt: '',
    icon: '',
    order_index: '0',
    published: false,
  });

  useEffect(() => {
    adminApiClient
      .get('/admin/help')
      .then((res) => {
        const article = (res.data || []).find((a: any) => a.id === id);
        if (!article) {
          toast.error(t('admin.help.not_found'));
          router.push('/admin/help');
          return;
        }
        setFormData({
          title: article.title || '',
          slug: article.slug || '',
          content: article.content || '',
          category: article.category || '',
          excerpt: article.excerpt || '',
          icon: article.icon || '',
          order_index: String(article.order_index ?? '0'),
          published: article.published ?? false,
        });
      })
      .catch(() => toast.error(t('admin.help.failed_load')))
      .finally(() => setLoading(false));
  }, [id, router]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, type, value } = e.target;
    if (type === 'checkbox') {
      setFormData({ ...formData, [name]: (e.target as HTMLInputElement).checked });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await adminApiClient.patch(`/admin/help/${id}`, {
        title: formData.title,
        slug: formData.slug,
        content: formData.content,
        category: formData.category,
        excerpt: formData.excerpt || null,
        icon: formData.icon || null,
        order_index: Number(formData.order_index) || 0,
        published: formData.published,
      });
      toast.success(t('admin.help.updated'));
      router.push('/admin/help');
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('admin.help.failed_update'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-sky-400" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <Link
          href="/admin/help"
          className="flex items-center gap-1 text-sm text-slate-400 hover:text-white transition"
        >
          <ArrowLeft className="h-4 w-4" /> {t('admin.plans.back', 'Back')}
        </Link>
        <h1 className="text-2xl font-bold text-white">{t('admin.help.edit_article', 'Edit Help Article')}</h1>
      </div>

      <form onSubmit={handleSubmit} className="max-w-3xl space-y-6">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 space-y-5">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-lg bg-sky-500/20 flex items-center justify-center">
              <HelpCircle className="h-5 w-5 text-sky-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">{t('admin.help.article_details', 'Article Details')}</h2>
              <p className="text-sm text-slate-400">{t('admin.help.update_details', 'Update the article details below')}</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-300">
              {t('admin.help.article_title', 'Title')} <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              name="title"
              required
              value={formData.title}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">
                {t('admin.help.slug', 'Slug')} <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                name="slug"
                required
                value={formData.slug}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">
                {t('admin.help.category', 'Category')} <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                name="category"
                required
                value={formData.category}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.help.icon', 'Icon (Lucide name)')}</label>
              <input
                type="text"
                name="icon"
                value={formData.icon}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">{t('admin.help.order_index', 'Order Index')}</label>
              <input
                type="number"
                name="order_index"
                min={0}
                value={formData.order_index}
                onChange={handleChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-300">{t('admin.help.excerpt', 'Excerpt')}</label>
            <input
              type="text"
              name="excerpt"
              value={formData.excerpt}
              onChange={handleChange}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-300">
              {t('admin.help.content', 'Content')} <span className="text-red-400">*</span>
            </label>
            <textarea
              name="content"
              required
              value={formData.content}
              onChange={handleChange}
              rows={12}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none resize-y"
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              name="published"
              id="published"
              checked={formData.published}
              onChange={handleChange}
              className="h-4 w-4 rounded border-slate-700 bg-slate-800 text-emerald-500 focus:ring-emerald-500"
            />
            <label htmlFor="published" className="text-sm font-medium text-slate-300">
              {t('admin.blog.published', 'Published')}
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          <Link
            href="/admin/help"
            className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-700 transition"
          >
            {t('admin.plans.cancel', 'Cancel')}
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-white hover:bg-sky-600 transition disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('admin.tenants.save_changes', 'Save Changes')}
          </button>
        </div>
      </form>
    </div>
  );
}
