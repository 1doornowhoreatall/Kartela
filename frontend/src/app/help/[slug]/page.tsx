'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, BookOpen, Loader2 } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import DOMPurify from 'isomorphic-dompurify';

interface HelpArticle {
  id: string;
  title: string;
  slug: string;
  content: string;
  category: string;
}

export default function HelpArticlePage() {
  const params = useParams();
  const slug = params.slug as string;
  const [article, setArticle] = useState<HelpArticle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/help/${slug}`)
      .then(res => { if (!res.ok) throw new Error('Not found'); return res.json(); })
      .then(data => {
        // {success, data:{data: article}}
        const payload = data?.data ?? data;
        setArticle(payload?.data ?? payload);
      })
      .catch(() => setError('Article not found'))
      .finally(() => setLoading(false));
  }, [slug]);

  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur-md sticky top-0 z-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <Link href="/"><Logo size="md" showText /></Link>
            <Link href="/help" className="flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-sky-600"><ArrowLeft className="h-4 w-4" />Help Center</Link>
          </div>
        </div>
      </header>

      {loading ? (
        <div className="flex items-center justify-center py-32"><Loader2 className="h-8 w-8 animate-spin text-sky-500" /></div>
      ) : error ? (
        <div className="text-center py-32"><p className="text-slate-500 mb-4">{error}</p><Link href="/help" className="text-sky-500 hover:underline">← Back to Help</Link></div>
      ) : article ? (
        <article className="py-16 lg:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2 mb-4">
              <BookOpen className="h-4 w-4 text-sky-500" />
              <span className="text-xs font-medium text-sky-600 uppercase">{article.category}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-8">{article.title}</h1>
            <div className="prose prose-slate max-w-none" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(article.content) }} />
          </div>
        </article>
      ) : null}

      <footer className="border-t border-slate-200 py-8 text-center text-sm text-slate-400">
        Still need help? <Link href="/contact" className="text-sky-500 hover:underline">Contact support</Link>
      </footer>
    </div>
  );
}
