'use client';

import { useState, useRef, useEffect } from 'react';
import { Share2, Download, Loader2, MessageCircle, Mail } from 'lucide-react';

/**
 * Type augmentation for Web Share API Level 2 (file sharing).
 * `navigator.canShare` with `files` is not in all TS DOM lib versions,
 * so we declare a compatible interface and cast at the call site.
 */
interface ShareDataWithFiles extends ShareData {
  files?: File[];
}

interface NavigatorWithShare {
  canShare?: (data?: ShareDataWithFiles) => boolean;
  share?: (data?: ShareDataWithFiles) => Promise<void>;
}

interface ShareButtonProps {
  /** Function that returns a PDF blob (fetched on demand) */
  fetchPdf: () => Promise<Blob>;
  /** Filename for download */
  filename?: string;
  /** Title/text for WhatsApp/email share message */
  shareTitle?: string;
  /** Label for the button */
  label?: string;
  /** Disabled state */
  disabled?: boolean;
}

export default function ShareButton({
  fetchPdf,
  filename = 'document.pdf',
  shareTitle = 'Document',
  label = 'Share',
  disabled = false,
}: ShareButtonProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const getBlob = async (): Promise<Blob | null> => {
    setLoading(true);
    try {
      return await fetchPdf();
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (blob?: Blob) => {
    const pdfBlob = blob ?? (await getBlob());
    if (!pdfBlob) return;
    const url = URL.createObjectURL(pdfBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setOpen(false);
  };

  /**
   * Native share via Web Share API (mobile).
   * Opens the native share sheet so the user can pick WhatsApp, Telegram, Email, etc.
   * and shares the ACTUAL PDF file. On desktop (no file-share support),
   * falls back to: download the PDF + open WhatsApp Web with a text message.
   */
  const handleNativeShare = async () => {
    const blob = await getBlob();
    if (!blob) return;

    const file = new File([blob], filename, { type: 'application/pdf' });
    const nav = navigator as NavigatorWithShare;

    if (nav.canShare && nav.canShare({ files: [file] })) {
      try {
        await nav.share!({
          files: [file],
          title: shareTitle,
          text: shareTitle,
        });
      } catch (err) {
        // User cancelled or error — fall back to download (but not on AbortError)
        if (err instanceof Error && err.name !== 'AbortError') {
          handleDownload(blob);
        }
      }
    } else {
      // Desktop fallback: download the file, then open WhatsApp Web with a text message
      handleDownload(blob);
      const message = encodeURIComponent(
        `${shareTitle}\n\nDokumenti u shkarkua. Bashkangjeni në WhatsApp.`,
      );
      window.open(`https://wa.me/?text=${message}`, '_blank');
    }
    setOpen(false);
  };

  const handleEmail = async () => {
    const blob = await getBlob();
    if (!blob) return;

    const file = new File([blob], filename, { type: 'application/pdf' });
    const nav = navigator as NavigatorWithShare;

    if (nav.canShare && nav.canShare({ files: [file] })) {
      try {
        await nav.share!({
          files: [file],
          title: shareTitle,
          text: shareTitle,
        });
      } catch (err) {
        if (err instanceof Error && err.name !== 'AbortError') {
          handleDownload(blob);
        }
      }
    } else {
      // Desktop fallback: download + open mailto
      handleDownload(blob);
      const subject = encodeURIComponent(shareTitle);
      const body = encodeURIComponent(
        `${shareTitle}\n\nDokumenti u shkarkua. Bashkangjeni në email.`,
      );
      window.open(`mailto:?subject=${subject}&body=${body}`, '_blank');
    }
    setOpen(false);
  };

  // Show the one-tap "Share" button only when the Web Share API is available
  const supportsFileShare =
    typeof navigator !== 'undefined' &&
    !!(navigator as NavigatorWithShare).canShare;

  return (
    <div className="relative inline-block" ref={dropdownRef}>
      <div className="inline-flex items-center gap-1">
        {/* Quick share button — one tap on mobile (native share sheet) */}
        {supportsFileShare && (
          <button
            type="button"
            onClick={handleNativeShare}
            disabled={disabled || loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Share2 className="h-3.5 w-3.5" />
            )}
            Share
          </button>
        )}

        {/* Dropdown button (good for desktop, always available) */}
        <button
          type="button"
          onClick={() => setOpen(!open)}
          disabled={disabled || loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm transition hover:border-sky-300 hover:text-sky-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-sky-600"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Share2 className="h-3.5 w-3.5" />
          )}
          {label}
        </button>
      </div>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-52 rounded-xl border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-600 dark:bg-slate-800">
          <button
            type="button"
            onClick={handleNativeShare}
            disabled={loading}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-slate-700 transition hover:bg-emerald-50 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-emerald-900/20"
          >
            <MessageCircle className="h-4 w-4 text-emerald-500" />
            WhatsApp / Share
          </button>

          <button
            type="button"
            onClick={handleEmail}
            disabled={loading}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-slate-700 transition hover:bg-amber-50 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-amber-900/20"
          >
            <Mail className="h-4 w-4 text-amber-500" />
            Email
          </button>

          <div className="my-1 border-t border-slate-100 dark:border-slate-700" />

          <button
            type="button"
            onClick={() => handleDownload()}
            disabled={loading}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-slate-700 transition hover:bg-blue-50 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-blue-900/20"
          >
            <Download className="h-4 w-4 text-blue-500" />
            Download PDF
          </button>
        </div>
      )}
    </div>
  );
}
