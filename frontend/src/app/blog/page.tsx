'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { 
  ArrowRight, 
  Calendar,
  Clock,
  Tag,
  ChevronRight,
  Search
} from 'lucide-react';
import { Logo } from '@/components/brand/logo';

const BLOG_POSTS = [
  {
    id: 1,
    title: 'The Future of EMR Systems in Albania',
    excerpt: 'How digital transformation is reshaping healthcare delivery in the Balkans.',
    category: 'Industry',
    date: '2024-03-15',
    readTime: '5 min read',
    featured: true,
    image: 'from-sky-400 to-emerald-400',
  },
  {
    id: 2,
    title: 'Guide to Albanian Fiscal Compliance',
    excerpt: 'Everything you need to know about meeting fiscal requirements for medical practices.',
    category: 'Compliance',
    date: '2024-03-10',
    readTime: '8 min read',
    featured: false,
    image: 'from-violet-400 to-pink-400',
  },
  {
    id: 3,
    title: '5 Ways to Improve Patient Experience',
    excerpt: 'Practical tips for making your clinic more patient-friendly.',
    category: 'Tips',
    date: '2024-03-05',
    readTime: '4 min read',
    featured: false,
    image: 'from-amber-400 to-orange-400',
  },
  {
    id: 4,
    title: 'Telemedicine Best Practices',
    excerpt: 'How to conduct effective virtual consultations with your patients.',
    category: 'Features',
    date: '2024-02-28',
    readTime: '6 min read',
    featured: false,
    image: 'from-emerald-400 to-teal-400',
  },
  {
    id: 5,
    title: 'Secure Patient Data Management',
    excerpt: 'Understanding GDPR and healthcare data protection in Albania.',
    category: 'Security',
    date: '2024-02-20',
    readTime: '7 min read',
    featured: false,
    image: 'from-rose-400 to-red-400',
  },
  {
    id: 6,
    title: 'Optimizing Clinic Workflow',
    excerpt: 'Streamline your daily operations with smart EMR configuration.',
    category: 'Tips',
    date: '2024-02-15',
    readTime: '5 min read',
    featured: false,
    image: 'from-cyan-400 to-blue-400',
  },
];

const CATEGORIES = ['All', 'Industry', 'Compliance', 'Tips', 'Features', 'Security'];

export default function BlogPage() {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredPosts = BLOG_POSTS.filter(post => {
    const matchesCategory = selectedCategory === 'All' || post.category === selectedCategory;
    const matchesSearch = post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          post.excerpt.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const featuredPost = BLOG_POSTS.find(p => p.featured);
  const regularPosts = filteredPosts.filter(p => !p.featured);

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200 shadow-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <Link href="/" className="flex-shrink-0">
              <Logo size="md" showText />
            </Link>
            <div className="hidden md:flex items-center gap-6">
              <Link href="/#features" className="text-sm font-medium text-slate-600 hover:text-sky-600 transition-colors">
                Features
              </Link>
              <Link href="/#pricing" className="text-sm font-medium text-slate-600 hover:text-sky-600 transition-colors">
                Pricing
              </Link>
              <Link href="/blog" className="text-sm font-medium text-sky-600">
                Blog
              </Link>
              <Link href="/contact" className="text-sm font-medium text-slate-600 hover:text-sky-600 transition-colors">
                Contact
              </Link>
            </div>
            <div className="flex items-center gap-4">
              <Link href="/login" className="text-sm font-medium text-slate-600 hover:text-sky-600 transition-colors">
                Sign In
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-600 transition-all"
              >
                Get Started <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="pt-32 pb-20 bg-gradient-to-br from-sky-50 to-emerald-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center max-w-3xl mx-auto"
          >
            <h1 className="text-4xl sm:text-5xl font-bold text-slate-900 mb-6">
              Healthcare Insights
            </h1>
            <p className="text-lg text-slate-600 mb-8 leading-relaxed">
              Expert advice, industry news, and tips for running a modern medical practice in Albania.
            </p>

            {/* Search */}
            <div className="relative max-w-xl mx-auto">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
              <input
                type="text"
                placeholder="Search articles..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-4 py-4 rounded-xl border border-slate-300 bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent text-sm"
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* Featured Post */}
      {featuredPost && selectedCategory === 'All' && !searchQuery && (
        <section className="py-12 bg-white">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="grid md:grid-cols-2 gap-0">
                <div className={`bg-gradient-to-br ${featuredPost.image} p-8 md:p-12 flex items-center justify-center min-h-[300px]`}>
                  <div className="text-white text-center">
                    <Tag className="h-12 w-12 mx-auto mb-4 opacity-80" />
                    <span className="text-sm font-medium opacity-80">{featuredPost.category}</span>
                  </div>
                </div>
                <div className="p-8 md:p-12">
                  <div className="flex items-center gap-4 text-sm text-slate-500 mb-4">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-4 w-4" />
                      {new Date(featuredPost.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-4 w-4" />
                      {featuredPost.readTime}
                    </span>
                  </div>
                  <h2 className="text-2xl font-bold text-slate-900 mb-4">{featuredPost.title}</h2>
                  <p className="text-slate-600 mb-6 leading-relaxed">{featuredPost.excerpt}</p>
                  <button className="inline-flex items-center gap-2 text-sky-600 font-semibold text-sm hover:text-sky-700">
                    Read Article <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </section>
      )}

      {/* Categories Filter */}
      <section className="py-8 bg-white border-b border-slate-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((category) => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                  selectedCategory === category
                    ? 'bg-sky-500 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Blog Posts Grid */}
      <section className="py-16 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {filteredPosts.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-slate-500">No articles found matching your criteria.</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {(selectedCategory === 'All' && !searchQuery ? regularPosts : filteredPosts).map((post, i) => (
                <motion.article
                  key={post.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow cursor-pointer group"
                >
                  <div className={`bg-gradient-to-br ${post.image} h-48 flex items-center justify-center`}>
                    <Tag className="h-10 w-10 text-white opacity-80" />
                  </div>
                  <div className="p-6">
                    <div className="flex items-center gap-4 text-xs text-slate-500 mb-3">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {new Date(post.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {post.readTime}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {post.category}
                      </span>
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900 mb-2 group-hover:text-sky-600 transition-colors">
                      {post.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{post.excerpt}</p>
                  </div>
                </motion.article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Newsletter CTA */}
      <section className="py-20 bg-gradient-to-br from-sky-50 to-emerald-50">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-2xl font-bold text-slate-900 mb-4">
            Stay updated
          </h2>
          <p className="text-slate-600 mb-6 max-w-2xl mx-auto">
            Get the latest healthcare insights and Kartela updates delivered to your inbox.
          </p>
          <form className="flex flex-col sm:flex-row items-center justify-center gap-3 max-w-md mx-auto">
            <input
              type="email"
              placeholder="Enter your email"
              className="w-full sm:flex-1 px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm"
            />
            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-sky-500 text-white font-semibold text-sm hover:bg-sky-600 transition-all"
            >
              Subscribe
            </button>
          </form>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 text-white py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <Logo size="sm" showText className="opacity-80" />
            <p className="text-sm text-slate-400">
              © {new Date().getFullYear()} Kartela.al. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
