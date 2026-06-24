'use client';

import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import '@/lib/i18n';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * Client-side error boundary for dashboard pages.
 * Catches React render errors and navigation errors without crashing the whole app.
 * Shows a localized, actionable error UI with retry navigation.
 */
export class DashboardErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false, error: null };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[DashboardErrorBoundary]', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return this.props.fallback ?? <DefaultDashboardError error={this.state.error} />;
    }
    return this.props.children;
  }
}

/** Renders inside a route's error.tsx to provide the dashboard error UI */
export function DashboardErrorUI({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-6 text-center">
      <div className="w-16 h-16 rounded-full bg-red-50 dark:bg-red-950/30 flex items-center justify-center mb-6">
        <svg className="w-8 h-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      </div>
      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">
        {t('errors.something_went_wrong', 'Something went wrong')}
      </h2>
      {error?.digest && (
        <p className="text-xs text-slate-400 mb-4 font-mono">Error ID: {error.digest}</p>
      )}
      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mb-8">
        {t('errors.dashboard_loading_failed', 'This page failed to load. Your data is safe.')}
      </p>
      <div className="flex items-center gap-3">
        <button
          onClick={reset}
          className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-600 transition-colors shadow-sm"
        >
          {t('common.retry', 'Try again')}
        </button>
        <a
          href="/dashboard"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          {t('common.back_to_dashboard', 'Back to dashboard')}
        </a>
      </div>
    </div>
  );
}

function DefaultDashboardError({ error }: { error: Error | null }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-6 text-center">
      <div className="w-16 h-16 rounded-full bg-red-50 dark:bg-red-950/30 flex items-center justify-center mb-6">
        <svg className="w-8 h-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      </div>
      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">
        {t('errors.something_went_wrong', 'Something went wrong')}
      </h2>
      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mb-8">
        {t('errors.dashboard_loading_failed', 'This page failed to load.')}
      </p>
      <button
        onClick={() => window.location.href = '/dashboard'}
        className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-600 transition-colors"
      >
        {t('common.back_to_dashboard', 'Back to dashboard')}
      </button>
    </div>
  );
}
