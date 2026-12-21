'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { 
  ArrowRight, Calendar, Clock, Tag, ChevronRight, Search, Loader2
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';

interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  category: string | null;
  image_url: string | null;
  featured: boolean;
  author_name: string | null;
  created_at: string;
}

export default function BlogPage() {
  const { t } = useTranslation();
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/blog`)
      .then(res => res.json())
      .then(data => {
        // Backend returns {success, data:{data:[...], meta}}. Unwrap the
        // paginated envelope so an empty blog renders the empty state instead of
        // crashing with "posts.find is not a function".
        const payload = data?.data ?? data;
        const list = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.data)
            ? payload.data
            : [];
        setPosts(list);
      })
      .catch(() => setPosts([]))
      .finally(() => setLoading(false));
  }, []);

  const featuredPost = posts.find(p => p.featured) || posts[0];

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur-md sticky top-0 z-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <Link href="/"><Logo size="md" showText /></Link>
            <Link href="/" className="text-sm font-medium text-slate-600 hover:text-sky-600">← Back</Link>
          </div>
        </div>
      </header>

      {loading ? (
        <div className="flex items-center justify-center py-32"><Loader2 className="h-8 w-8 animate-spin text-sky-500" /></div>
      ) : posts.length === 0 ? (
        <div className="text-center py-32 text-slate-500">No blog posts yet.</div>
      ) : (
        <>
          {/* Featured Post */}
          {featuredPost && (
            <section className="py-16 lg:py-24 bg-gradient-to-br from-sky-50 to-emerald-50">
              <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <Link href={`/blog/${featuredPost.slug}`} className="group block">
                  <div className="rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden hover:shadow-2xl transition-shadow">
                    <div className="p-8 lg:p-12">
                      <div className="flex items-center gap-3 mb-4">
                        {featuredPost.category && (
                          <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-700">{featuredPost.category}</span>
                        )}
                        <span className="text-xs text-slate-400 flex items-center gap-1"><Clock className="h-3 w-3" />{new Date(featuredPost.created_at).toLocaleDateString()}</span>
                      </div>
                      <h2 className="text-3xl lg:text-4xl font-bold text-slate-900 group-hover:text-sky-600 transition-colors">{featuredPost.title}</h2>
                      <p className="mt-4 text-lg text-slate-600 max-w-2xl">{featuredPost.excerpt}</p>
                      <div className="mt-6 inline-flex items-center gap-2 text-sky-600 font-semibold">{t('blog.read_more')} <ArrowRight className="h-4 w-4" /></div>
                    </div>
                  </div>
                </Link>
              </div>
            </section>
          )}

          {/* All Posts */}
          <section className="py-16 lg:py-24">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <h2 className="text-2xl font-bold text-slate-900 mb-8">All Articles</h2>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {posts.map((post) => (
                  <Link key={post.id} href={`/blog/${post.slug}`} className="group block rounded-xl border border-slate-200 bg-white p-6 hover:shadow-lg hover:border-sky-200 transition-all">
                    <div className="flex items-center gap-2 mb-3">
                      {post.category && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{post.category}</span>}
                      <span className="text-[10px] text-slate-400">{new Date(post.created_at).toLocaleDateString()}</span>
                    </div>
                    <h3 className="font-semibold text-slate-900 group-hover:text-sky-600 transition-colors">{post.title}</h3>
                    <p className="mt-2 text-sm text-slate-500 line-clamp-2">{post.excerpt}</p>
                    {post.author_name && <p className="mt-3 text-xs text-slate-400">By {post.author_name}</p>}
                  </Link>
                ))}
              </div>
            </div>
          </section>
        </>
      )}

      {/* Footer */}
      <footer className="border-t border-slate-200 py-8 text-center text-sm text-slate-400">
        <Link href="/" className="hover:text-sky-500">Kartela.al</Link>
      </footer>
    </div>
  );
}
