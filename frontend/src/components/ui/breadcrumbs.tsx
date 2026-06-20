'use client';

import Link from 'next/link';
import { ChevronRight, Home } from 'lucide-react';

interface BreadcrumbItem {
  label: string;
  href?: string;
}

export default function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4">
      <ol className="flex items-center gap-1 text-sm text-slate-500 dark:text-slate-400">
        <li>
          <Link
            href="/dashboard"
            className="flex items-center gap-1 hover:text-sky-600 dark:hover:text-sky-400 transition-colors min-h-[44px] px-2 -ml-2"
          >
            <Home className="h-4 w-4" />
            <span className="sr-only">Dashboard</span>
          </Link>
        </li>
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-1">
            <ChevronRight className="h-3.5 w-3.5 text-slate-300 dark:text-slate-600" />
            {item.href ? (
              <Link
                href={item.href}
                className="hover:text-sky-600 dark:hover:text-sky-400 transition-colors px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[44px] flex items-center"
              >
                {item.label}
              </Link>
            ) : (
              <span className="font-medium text-slate-900 dark:text-white px-2 py-1">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
