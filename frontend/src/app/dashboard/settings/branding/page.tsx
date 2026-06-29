'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Palette, Loader2, Save, CheckCircle, Image, Type, FileText } from 'lucide-react';
import apiClient from '@/lib/api-client';
import { toast } from '@/store/use-toast-store';
import { SectionCard } from '@/components/dashboard/pro-shell';

export default function BrandingSettingsPage() {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);

  // Per-section save states
  const [sectionSaving, setSectionSaving] = useState<Record<string, boolean>>({ visuals: false, pdf: false });
  const [sectionSaved, setSectionSaved] = useState<Record<string, boolean>>({ visuals: false, pdf: false });
  const [sectionError, setSectionError] = useState<Record<string, string>>({ visuals: '', pdf: '' });

  const setSectionState = (section: string, update: Partial<{ saving: boolean; saved: boolean; error: string }>) => {
    if ('saving' in update) setSectionSaving(prev => ({ ...prev, [section]: update.saving! }));
    if ('saved' in update) setSectionSaved(prev => ({ ...prev, [section]: update.saved! }));
    if ('error' in update) setSectionError(prev => ({ ...prev, [section]: update.error! }));
  };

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

  // Save only the visual/branding fields
  const handleSaveVisuals = async () => {
    setSectionState('visuals', { saving: true, saved: false, error: '' });
    try {
      await apiClient.patch('/tenant', {
        logo_url: form.logo_url || undefined,
        clinic_stamp_url: form.clinic_stamp_url || undefined,
        primary_color: form.primary_color,
        secondary_color: form.secondary_color,
      });
      setSectionState('visuals', { saving: false, saved: true });
      toast.success(t('settings.branding.visuals_saved', 'Cilësimet vizuale u ruajtën'));
    } catch (err: any) {
      const msg = err.response?.data?.message || t('settings.branding.save_failed', 'Ruajtja dështoi');
      setSectionState('visuals', { saving: false, error: msg });
      toast.error(msg);
    }
  };

  // Save only the PDF text fields
  const handleSavePdf = async () => {
    setSectionState('pdf', { saving: true, saved: false, error: '' });
    try {
      await apiClient.patch('/tenant', {
        pdf_header_text: form.pdf_header_text || undefined,
        pdf_footer_text: form.pdf_footer_text || undefined,
      });
      setSectionState('pdf', { saving: false, saved: true });
      toast.success(t('settings.branding.pdf_saved', 'Cilësimet e PDF u ruajtën'));
    } catch (err: any) {
      const msg = err.response?.data?.message || t('settings.branding.save_failed', 'Ruajtja dështoi');
      setSectionState('pdf', { saving: false, error: msg });
      toast.error(msg);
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
          {t('settings.branding.subtitle', 'Customize how your clinic appears on PDFs, receipts, and documents.')}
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

      {/* Visual Branding Section */}
      <SectionCard
        title={t('settings.branding.visuals_title', 'Visual Branding')}
        description={t('settings.branding.visuals_desc', 'Logo, stamp, and colors')}
        icon={Image}
        actions={
          <SectionSaveIndicator section="visuals" saving={sectionSaving.visuals} saved={sectionSaved.visuals} errorMsg={sectionError.visuals} />
        }
      >
        <div className="space-y-5">
          {/* Logo URL */}
          <div>
            <label className={labelClass}>{t('settings.branding.logo_url', 'Logo URL')}</label>
            <div className="flex gap-2">
              <input type="text" value={form.logo_url} onChange={e => { setForm({...form, logo_url: e.target.value}); setSectionState('visuals', { saved: false }); }}
                placeholder="https://..." className={inputClass} />
            </div>
            <p className="text-xs text-slate-400 mt-1">{t('settings.branding.logo_hint', 'Paste a URL to your clinic logo image.')}</p>
          </div>

          {/* Stamp URL */}
          <div>
            <label className={labelClass}>{t('settings.branding.stamp_url', 'Clinic Stamp URL')}</label>
            <input type="text" value={form.clinic_stamp_url} onChange={e => { setForm({...form, clinic_stamp_url: e.target.value}); setSectionState('visuals', { saved: false }); }}
              placeholder="https://..." className={inputClass} />
            <p className="text-xs text-slate-400 mt-1">{t('settings.branding.stamp_hint', 'Optional stamp/signature image for PDF documents.')}</p>
          </div>

          {/* Colors */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>{t('settings.branding.primary_color', 'Primary Color')}</label>
              <div className="flex gap-2">
                <input type="color" value={form.primary_color} onChange={e => { setForm({...form, primary_color: e.target.value}); setSectionState('visuals', { saved: false }); }}
                  className="h-10 w-10 rounded-lg border border-slate-200 cursor-pointer" />
                <input type="text" value={form.primary_color} onChange={e => { setForm({...form, primary_color: e.target.value}); setSectionState('visuals', { saved: false }); }}
                  className={inputClass} placeholder="#2563eb" />
              </div>
            </div>
            <div>
              <label className={labelClass}>{t('settings.branding.secondary_color', 'Secondary Color')}</label>
              <div className="flex gap-2">
                <input type="color" value={form.secondary_color} onChange={e => { setForm({...form, secondary_color: e.target.value}); setSectionState('visuals', { saved: false }); }}
                  className="h-10 w-10 rounded-lg border border-slate-200 cursor-pointer" />
                <input type="text" value={form.secondary_color} onChange={e => { setForm({...form, secondary_color: e.target.value}); setSectionState('visuals', { saved: false }); }}
                  className={inputClass} placeholder="#ffffff" />
              </div>
            </div>
          </div>

          {/* Save Visuals */}
          <div className="flex items-center gap-3 pt-2">
            <button onClick={handleSaveVisuals} disabled={sectionSaving.visuals}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-600 transition-colors disabled:opacity-50">
              {sectionSaving.visuals ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {t('settings.branding.save_visuals', 'Ruaj Cilësimet Vizuale')}
            </button>
            {sectionSaved.visuals && !sectionSaving.visuals && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                <CheckCircle className="h-3.5 w-3.5" />
                {t('common.saved', 'U ruajt')}
              </span>
            )}
          </div>
        </div>
      </SectionCard>

      {/* PDF Text Section */}
      <SectionCard
        title={t('settings.branding.pdf_title', 'PDF Text')}
        description={t('settings.branding.pdf_desc', 'Header and footer text for PDFs')}
        icon={FileText}
        actions={
          <SectionSaveIndicator section="pdf" saving={sectionSaving.pdf} saved={sectionSaved.pdf} errorMsg={sectionError.pdf} />
        }
      >
        <div className="space-y-5">
          {/* PDF Header Text */}
          <div>
            <label className={labelClass}>{t('settings.branding.pdf_header', 'PDF Header Text')}</label>
            <input type="text" value={form.pdf_header_text} onChange={e => { setForm({...form, pdf_header_text: e.target.value}); setSectionState('pdf', { saved: false }); }}
              placeholder={t('settings.branding.pdf_header_placeholder', "p.sh. 'Klinika Jonë — Tiranë'")} className={inputClass} />
          </div>

          {/* PDF Footer Text */}
          <div>
            <label className={labelClass}>{t('settings.branding.pdf_footer', 'PDF Footer Text')}</label>
            <input type="text" value={form.pdf_footer_text} onChange={e => { setForm({...form, pdf_footer_text: e.target.value}); setSectionState('pdf', { saved: false }); }}
              placeholder={t('settings.branding.pdf_footer_placeholder', "p.sh. 'Faleminderit që zgjodhët Klinikën Jonë'")} className={inputClass} />
          </div>

          {/* Save PDF */}
          <div className="flex items-center gap-3 pt-2">
            <button onClick={handleSavePdf} disabled={sectionSaving.pdf}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-600 transition-colors disabled:opacity-50">
              {sectionSaving.pdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {t('settings.branding.save_pdf', 'Ruaj Cilësimet e PDF')}
            </button>
            {sectionSaved.pdf && !sectionSaving.pdf && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                <CheckCircle className="h-3.5 w-3.5" />
                {t('common.saved', 'U ruajt')}
              </span>
            )}
          </div>
        </div>
      </SectionCard>
    </div>
  );
}

function SectionSaveIndicator({ section, saving, saved, errorMsg }: { section: string; saving: boolean; saved: boolean; errorMsg: string }) {
  const { t } = useTranslation();
  return (
   <div className="flex items-center gap-2">
    {saved && !saving && (
     <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
      <CheckCircle className="h-3.5 w-3.5" />
      {t('common.saved', 'U ruajt')}
     </span>
    )}
    {saving && (
     <span className="inline-flex items-center gap-1 text-xs text-sky-500">
      <Loader2 className="h-3.5 w-3.5 animate-spin" />
      {t('common.saving', 'Duke ruajtur...')}
     </span>
    )}
    {errorMsg && !saving && (
     <span className="text-xs text-red-500">{errorMsg}</span>
    )}
   </div>
  );
}
