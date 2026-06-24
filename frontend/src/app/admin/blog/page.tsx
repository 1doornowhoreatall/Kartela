'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Loader2, FileText, Plus, Pencil, Trash2, CheckCircle2, XCircle, Star } from 'lucide-react';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import adminApiClient from '@/lib/admin-api-client';
import { toast } from '@/store/use-toast-store';

interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  category: string | null;
  image_url: string | null;
  published: boolean;
  featured: boolean;
  author_name: string | null;
  created_at: string;
  updated_at: string;
}

export default function AdminBlogPage() {
  const { t } = useTranslation();
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [postToDelete, setPostToDelete] = useState<BlogPost | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadPosts = async () => {
    setLoading(true);
    try {
      const res = await adminApiClient.get('/admin/blog');
      setPosts(res.data || []);
    } catch {
      setPosts([]);
      toast.error(t('admin.blog.failed_load'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPosts();
  }, []);

  const handleTogglePublish = async (post: BlogPost) => {
    try {
      await adminApiClient.patch(`/admin/blog/${post.id}`, {
        published: !post.published,
      });
      toast.success(post.published ? t('admin.blog.unpublished') : t('admin.blog.published'));
      loadPosts();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('admin.blog.failed_toggle'));
    }
  };

  const handleDelete = async () => {
    if (!postToDelete) return;
    setDeleting(true);
    try {
      await adminApiClient.delete(`/admin/blog/${postToDelete.id}`);
      toast.success(t('admin.blog.deleted'));
      setPostToDelete(null);
      loadPosts();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('admin.blog.failed_delete'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <ConfirmDialog
        isOpen={Boolean(postToDelete)}
        onClose={() => setPostToDelete(null)}
        onConfirm={handleDelete}
        title={t('admin.blog.delete_post', 'Delete post')}
        message={`${t('admin.blog.delete_confirm')} "${postToDelete?.title ?? ''}"`}
        confirmLabel={t('admin.blog.delete', 'Delete')}
        cancelLabel={t('common.cancel', 'Cancel')}
        variant="warning"
        loading={deleting}
      />
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">{t('admin.blog.title', 'Blog Posts')}</h1>
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-400">{posts.length} {t('admin.blog.total')}</span>
          <Link
            href="/admin/blog/new"
            className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-600 transition"
          >
            <Plus className="h-4 w-4" /> {t('admin.blog.create', 'New Post')}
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
                <th className="px-4 py-3 font-medium">{t('admin.blog.post_title', 'Title')}</th>
                <th className="px-4 py-3 font-medium">{t('admin.blog.category', 'Category')}</th>
                <th className="px-4 py-3 font-medium">{t('admin.blog.status', 'Status')}</th>
                <th className="px-4 py-3 font-medium">{t('admin.blog.date', 'Date')}</th>
                <th className="px-4 py-3 font-medium">{t('admin.plans.actions', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 bg-slate-950">
              {posts.map((post) => (
                <tr key={post.id} className="hover:bg-slate-900/50 transition">
                  <td className="px-4 py-3 text-white font-medium">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-slate-500" />
                      <div>
                        <div className="flex items-center gap-1.5">
                          {post.title}
                          {post.featured && (
                            <Star className="h-3.5 w-3.5 text-amber-400 fill-amber-400" />
                          )}
                        </div>
                        {post.excerpt && (
                          <div className="text-xs text-slate-500 truncate max-w-[300px] mt-0.5">
                            {post.excerpt}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-300">{post.category || '—'}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => handleTogglePublish(post)}
                      className={`inline-flex items-center gap-1 text-xs font-medium cursor-pointer ${
                        post.published
                          ? 'text-emerald-400 hover:text-emerald-300'
                          : 'text-slate-500 hover:text-slate-400'
                      } transition`}
                    >
                      {post.published ? (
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
                  <td className="px-4 py-3 text-slate-400 text-xs">
                    {new Date(post.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Link
                        href={`/admin/blog/${post.id}/edit`}
                        className="flex items-center gap-1 text-xs font-medium text-slate-300 hover:text-white transition"
                      >
                        <Pencil className="h-3.5 w-3.5" /> {t('admin.plans.edit', 'Edit')}
                      </Link>
                      <button
                        onClick={() => setPostToDelete(post)}
                        className="flex items-center gap-1 text-xs font-medium text-red-400 hover:text-red-300 transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> {t('admin.blog.delete', 'Delete')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {posts.length === 0 && (
            <div className="px-4 py-10 text-center text-slate-500 text-sm">
              {t('admin.blog.no_posts')}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
