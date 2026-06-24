'use client';

import { useState, useRef, useEffect } from 'react';
import { Share2, Copy, MessageCircle, Mail, Download, Check, Loader2 } from 'lucide-react';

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
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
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

  // Cleanup object URL on unmount
  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  const getBlobAndUrl = async (): Promise<string | null> => {
    if (objectUrl) return objectUrl;
    setLoading(true);
    try {
      const blob = await fetchPdf();
      const url = URL.createObjectURL(blob);
      setObjectUrl(url);
      return url;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  };

  const handleCopyLink = async () => {
    const url = await getBlobAndUrl();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textArea = document.createElement('textarea');
      textArea.value = url;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleWhatsApp = async () => {
    const url = await getBlobAndUrl();
    if (!url) return;
    const message = encodeURIComponent(`${shareTitle}\n${url}`);
    window.open(`https://wa.me/?text=${message}`, '_blank');
    setOpen(false);
  };

  const handleEmail = async () => {
    const url = await getBlobAndUrl();
    if (!url) return;
    const subject = encodeURIComponent(shareTitle);
    const body = encodeURIComponent(`Here is your document: ${url}`);
    window.open(`mailto:?subject=${subject}&body=${body}`, '_blank');
    setOpen(false);
  };

  const handleDownload = async () => {
    const url = await getBlobAndUrl();
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setOpen(false);
  };

  return (
    <div className="relative inline-block" ref={dropdownRef}>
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

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-48 rounded-xl border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-600 dark:bg-slate-800">
          <button
            type="button"
            onClick={handleWhatsApp}
            disabled={loading}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-slate-700 transition hover:bg-emerald-50 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-emerald-900/20"
          >
            <MessageCircle className="h-4 w-4 text-emerald-500" />
            WhatsApp
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            disabled={loading}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-slate-700 transition hover:bg-sky-50 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-sky-900/20"
          >
            {copied ? (
              <Check className="h-4 w-4 text-green-500" />
            ) : (
              <Copy className="h-4 w-4 text-sky-500" />
            )}
            {copied ? 'Copied!' : 'Copy Link'}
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
            onClick={handleDownload}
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
