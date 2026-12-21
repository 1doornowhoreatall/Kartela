'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ArrowRight, Search, ChevronDown, BookOpen, HelpCircle, Loader2
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';

interface HelpArticle {
  id: string;
  title: string;
  slug: string;
  content: string;
  category: string;
  excerpt: string | null;
  icon: string | null;
  order_index: number;
}

export default function HelpPage() {
  const [articles, setArticles] = useState<HelpArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [openCategory, setOpenCategory] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/help`)
      .then(res => res.json())
      .then(data => {
        // Backend groups published articles by category. Accept both the
        // grouped object and a plain array so the page never calls reduce() on
        // a non-array (the previous "articles.reduce is not a function" crash).
        const payload = data?.data ?? data;
        // API shape: {success, data:{data:{"Getting started":[article,...]}}}.
        // Flatten the category map in either wrapper position.
        const contained = payload?.data ?? payload;
        const raw = Array.isArray(contained)
          ? contained
          : contained && typeof contained === 'object'
            ? Object.values(contained).flat()
            : [];
        setArticles(Array.isArray(raw) ? raw : []);
      })
      .catch(() => setArticles([]))
      .finally(() => setLoading(false));
  }, []);

  // Group by category
  const categories = articles.reduce((acc, article) => {
    if (!acc[article.category]) acc[article.category] = [];
    acc[article.category].push(article);
    return acc;
  }, {} as Record<string, HelpArticle[]>);

  // Sort categories and articles
  const sortedCategories = Object.entries(categories).sort(([a], [b]) => a.localeCompare(b));
  for (const [, list] of sortedCategories) {
    list.sort((a, b) => a.order_index - b.order_index);
  }

  const filteredCategories = search
    ? sortedCategories
        .map(([cat, arts]) => [cat, arts.filter(a =>
            a.title.toLowerCase().includes(search.toLowerCase()) ||
            a.excerpt?.toLowerCase().includes(search.toLowerCase())
          )] as [string, HelpArticle[]])
        .filter(([, arts]) => arts.length > 0)
    : sortedCategories;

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

      {/* Hero */}
      <section className="py-16 lg:py-24 bg-gradient-to-br from-sky-50 to-emerald-50">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
          <HelpCircle className="h-12 w-12 text-sky-500 mx-auto mb-4" />
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">Help Center</h1>
          <p className="text-slate-600 mb-8">Find answers to common questions about using Kartela EMR.</p>
          <div className="relative max-w-md mx-auto">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search help articles..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm focus:border-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-100"
            />
          </div>
        </div>
      </section>

      {/* Articles */}
      <section className="py-16 lg:py-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          {loading ? (
            <div className="flex items-center justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-sky-500" /></div>
          ) : filteredCategories.length === 0 ? (
            <div className="text-center py-16 text-slate-500">No help articles found.</div>
          ) : (
            <div className="space-y-4">
              {filteredCategories.map(([category, arts]) => (
                <div key={category} className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <button
                    onClick={() => setOpenCategory(openCategory === category ? null : category)}
                    className="flex w-full items-center justify-between px-6 py-4 text-left hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <BookOpen className="h-5 w-5 text-sky-500" />
                      <h3 className="font-semibold text-slate-900">{category}</h3>
                      <span className="text-xs text-slate-400">
                        ({arts.length} {arts.length === 1 ? 'article' : 'articles'})
                      </span>
                    </div>
                    <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${openCategory === category ? 'rotate-180' : ''}`} />
                  </button>
                  <AnimatePresence>
                    {openCategory === category && (
                      <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                        <div className="border-t border-slate-100 px-6 py-2 divide-y divide-slate-50">
                          {arts.map((article) => (
                            <Link key={article.id} href={`/help/${article.slug}`} className="flex items-center justify-between py-3 group">
                              <div>
                                <p className="text-sm font-medium text-slate-700 group-hover:text-sky-600 transition-colors">{article.title}</p>
                                {article.excerpt && <p className="text-xs text-slate-400 mt-0.5">{article.excerpt}</p>}
                              </div>
                              <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-sky-500 transition-colors" />
                            </Link>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 py-8 text-center text-sm text-slate-400">
        Can&apos;t find what you&apos;re looking for? <Link href="/contact" className="text-sky-500 hover:underline">Contact support</Link>
      </footer>
    </div>
  );
}
