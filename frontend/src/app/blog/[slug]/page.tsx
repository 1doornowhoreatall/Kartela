'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Clock, Tag, Loader2 } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import DOMPurify from 'isomorphic-dompurify';

interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  category: string | null;
  author_name: string | null;
  created_at: string;
}

export default function BlogPostPage() {
  const params = useParams();
  const slug = params.slug as string;
  const [post, setPost] = useState<BlogPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/blog/${slug}`)
      .then(res => { if (!res.ok) throw new Error('Not found'); return res.json(); })
      .then(data => {
        // {success, data:{data: post}}
        const payload = data?.data ?? data;
        setPost(payload?.data ?? payload);
      })
      .catch(() => setError('Post not found'))
      .finally(() => setLoading(false));
  }, [slug]);

  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur-md sticky top-0 z-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <Link href="/"><Logo size="md" showText /></Link>
            <Link href="/blog" className="flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-sky-600"><ArrowLeft className="h-4 w-4" />Blog</Link>
          </div>
        </div>
      </header>

      {loading ? (
        <div className="flex items-center justify-center py-32"><Loader2 className="h-8 w-8 animate-spin text-sky-500" /></div>
      ) : error ? (
        <div className="text-center py-32"><p className="text-slate-500 mb-4">{error}</p><Link href="/blog" className="text-sky-500 hover:underline">← Back to Blog</Link></div>
      ) : post ? (
        <article className="py-16 lg:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 mb-4">
              {post.category && <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-700">{post.category}</span>}
              <span className="text-xs text-slate-400 flex items-center gap-1"><Clock className="h-3 w-3" />{new Date(post.created_at).toLocaleDateString()}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-6">{post.title}</h1>
            {post.author_name && <p className="text-sm text-slate-500 mb-8">By {post.author_name}</p>}
            <div className="prose prose-slate max-w-none" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(post.content) }} />
          </div>
        </article>
      ) : null}
    </div>
  );
}
