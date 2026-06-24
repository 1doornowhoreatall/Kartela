'use client';

import { useEffect, useRef, useCallback } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  /** Tailwind max-width class — mobile-first sm/md/lg breakpoints */
  maxWidth?: string;
  /** Optional footer slot */
  footer?: React.ReactNode;
  /** Disable click-outside-to-close */
  preventCloseOnOverlayClick?: boolean;
  /** aria-describedby id for body content */
  describedBy?: string;
}

export default function Modal({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
  footer,
  preventCloseOnOverlayClick = false,
  describedBy,
}: ModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const titleId = useRef(`modal-title-${Math.random().toString(36).slice(2)}`);

  // ── Scroll lock: prevent body scroll when modal is open ──────────────────
  useEffect(() => {
    if (!isOpen) return;
    const scrollY = window.scrollY;
    const html = document.documentElement;
    const body = document.body;

    const originalOverflow = html.style.overflow;
    const originalPaddingRight = body.style.paddingRight;
    const originalBodyOverflow = body.style.overflow;

    // Account for any scrollbar width to prevent layout shift
    const scrollbarWidth = window.innerWidth - html.clientWidth;
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }

    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    body.style.position = 'relative';
    body.style.top = `-${scrollY}px`;

    return () => {
      html.style.overflow = originalOverflow;
      body.style.overflow = originalBodyOverflow;
      body.style.position = '';
      body.style.top = '';
      body.style.paddingRight = originalPaddingRight;
      window.scrollTo(0, scrollY);
    };
  }, [isOpen]);

  // ── Focus trap: store/restore focus ───────────────────────────────────────
  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement as HTMLElement;
      setTimeout(() => contentRef.current?.focus(), 50);
    } else if (previousFocusRef.current) {
      previousFocusRef.current.focus();
    }
  }, [isOpen]);

  // ── Escape key closes modal ───────────────────────────────────────────────
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    },
    [onClose],
  );

  useEffect(() => {
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, handleKeyDown]);

  // ── Tab focus trap ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isOpen) return;
    const handleTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !contentRef.current) return;
      const focusable = contentRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', handleTab);
    return () => document.removeEventListener('keydown', handleTab);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId.current : undefined}
      aria-describedby={describedBy}
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm"
      onClick={(e) => {
        if (!preventCloseOnOverlayClick && e.target === overlayRef.current) {
          onClose();
        }
      }}
    >
      <div
        ref={contentRef}
        tabIndex={-1}
        className={`
          w-full bg-white dark:bg-slate-900 rounded-none sm:rounded-2xl
          shadow-2xl outline-none
          flex flex-col
          max-h-[100dvh] sm:max-h-[90dvh]
          ${maxWidth}
        `}
      >
        {/* ── Header ──────────────────────────────────────────────────────── */}
        {title && (
          <div className="flex items-center justify-between shrink-0 border-b border-slate-200 dark:border-slate-700 px-4 sm:px-6 py-3 sm:py-4">
            <h2
              id={titleId.current}
              className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white"
            >
              {title}
            </h2>
            <button
              onClick={onClose}
              aria-label="Close dialog"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}

        {/* ── Body ────────────────────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
          {children}
        </div>

        {/* ── Footer ──────────────────────────────────────────────────────── */}
        {footer && (
          <div className="shrink-0 border-t border-slate-200 dark:border-slate-700 px-4 sm:px-6 py-4 bg-slate-50 dark:bg-slate-900/50">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
