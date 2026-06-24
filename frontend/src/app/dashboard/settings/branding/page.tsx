'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Palette, Upload, Loader2, Save } from 'lucide-react';
import apiClient from '@/lib/api-client';
import { toast } from '@/store/use-toast-store';

export default function BrandingSettingsPage() {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    logo_url: '',
    clinic_stamp_url: '',
    primary_color: '#2563eb',
    secondary_color: '#ffffff',
    pdf_header_text: '',
    pdf_footer_text: '',
  });

  useEffect(() => {
    apiClient.get('/tenant')
      .then(res => {
        const tenant = res.data?.data || res.data || {};
        setForm({
          name: tenant.name || '',
          logo_url: tenant.logo_url || '',
          clinic_stamp_url: tenant.clinic_stamp_url || '',
          primary_color: tenant.primary_color || '#2563eb',
          secondary_color: tenant.secondary_color || '#ffffff',
          pdf_header_text: tenant.pdf_header_text || '',
          pdf_footer_text: tenant.pdf_footer_text || '',
        });
      })
      .catch(() => toast.error('Failed to load branding settings'))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiClient.patch('/tenant', {
        logo_url: form.logo_url || undefined,
        clinic_stamp_url: form.clinic_stamp_url || undefined,
        primary_color: form.primary_color,
        secondary_color: form.secondary_color,
        pdf_header_text: form.pdf_header_text || undefined,
        pdf_footer_text: form.pdf_footer_text || undefined,
      });
      toast.success('Branding settings saved');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-sky-500" /></div>;
  }

  const inputClass = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 placeholder:text-slate-400 focus:border-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200";
  const labelClass = "block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5";

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Palette className="h-6 w-6 text-sky-500" />
          {t('settings.branding.title', 'Branding & PDF Settings')}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Customize how your clinic appears on PDFs, receipts, and documents.
        </p>
      </div>

      {/* Preview Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 mb-8 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">Preview</h3>
        <div className="rounded-xl border border-slate-200 p-4" style={{ backgroundColor: form.primary_color }}>
          <div className="flex items-center gap-3">
            {form.logo_url && (
              <img src={form.logo_url} alt="Logo" className="h-10 w-10 rounded-lg object-contain bg-white p-1" />
            )}
            <div>
              <p className="text-sm font-bold text-white">{form.name || 'Clinic Name'}</p>
              <p className="text-xs text-white/70">{form.pdf_header_text || 'Header text preview'}</p>
            </div>
          </div>
        </div>
        <div className="mt-2 rounded-b-xl border border-t-0 border-slate-200 p-3 text-center" style={{ backgroundColor: form.secondary_color }}>
          <p className="text-xs text-slate-500">{form.pdf_footer_text || 'Footer text preview'}</p>
        </div>
      </div>

      <div className="space-y-6 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        {/* Logo URL */}
        <div>
          <label className={labelClass}>Logo URL</label>
          <div className="flex gap-2">
            <input type="text" value={form.logo_url} onChange={e => setForm({...form, logo_url: e.target.value})}
              placeholder="https://..." className={inputClass} />
          </div>
          <p className="text-xs text-slate-400 mt-1">Paste a URL to your clinic logo image.</p>
        </div>

        {/* Stamp URL */}
        <div>
          <label className={labelClass}>Clinic Stamp URL</label>
          <input type="text" value={form.clinic_stamp_url} onChange={e => setForm({...form, clinic_stamp_url: e.target.value})}
            placeholder="https://..." className={inputClass} />
          <p className="text-xs text-slate-400 mt-1">Optional stamp/signature image for PDF documents.</p>
        </div>

        {/* Colors */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Primary Color</label>
            <div className="flex gap-2">
              <input type="color" value={form.primary_color} onChange={e => setForm({...form, primary_color: e.target.value})}
                className="h-10 w-10 rounded-lg border border-slate-200 cursor-pointer" />
              <input type="text" value={form.primary_color} onChange={e => setForm({...form, primary_color: e.target.value})}
                className={inputClass} placeholder="#2563eb" />
            </div>
          </div>
          <div>
            <label className={labelClass}>Secondary Color</label>
            <div className="flex gap-2">
              <input type="color" value={form.secondary_color} onChange={e => setForm({...form, secondary_color: e.target.value})}
                className="h-10 w-10 rounded-lg border border-slate-200 cursor-pointer" />
              <input type="text" value={form.secondary_color} onChange={e => setForm({...form, secondary_color: e.target.value})}
                className={inputClass} placeholder="#ffffff" />
            </div>
          </div>
        </div>

        {/* PDF Header Text */}
        <div>
          <label className={labelClass}>PDF Header Text</label>
          <input type="text" value={form.pdf_header_text} onChange={e => setForm({...form, pdf_header_text: e.target.value})}
            placeholder="e.g. 'Klinika Jonë — Tiranë'" className={inputClass} />
        </div>

        {/* PDF Footer Text */}
        <div>
          <label className={labelClass}>PDF Footer Text</label>
          <input type="text" value={form.pdf_footer_text} onChange={e => setForm({...form, pdf_footer_text: e.target.value})}
            placeholder="e.g. 'Faleminderit që zgjodhët Klinikën Jonë'" className={inputClass} />
        </div>

        {/* Save */}
        <button onClick={handleSave} disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-6 py-3 text-sm font-semibold text-white hover:bg-sky-600 transition-colors disabled:opacity-50">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Branding Settings
        </button>
      </div>
    </div>
  );
}
