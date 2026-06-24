'use client';

import { useEffect, useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CheckCircle, ImageIcon, Loader2, Palette, Save, Stamp, Type } from 'lucide-react';
import { PageShell, PageHeader, SectionCard, AlertBanner } from '@/components/dashboard/pro-shell';
import Breadcrumbs from '@/components/ui/breadcrumbs';
import apiClient from '@/lib/api-client';
import { useSessionStore } from '@/store/use-session-store';

interface BrandingData {
  primary_color?: string;
  secondary_color?: string;
  pdf_header_text?: string;
  pdf_footer_text?: string;
  logo_url?: string;
  stamp_url?: string;
}

export default function BrandingPage() {
  const { t } = useTranslation();
  const { user } = useSessionStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const stampInputRef = useRef<HTMLInputElement>(null);

  const [branding, setBranding] = useState<BrandingData>({});
  const [form, setForm] = useState<BrandingData>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingStamp, setUploadingStamp] = useState(false);

  useEffect(() => {
    async function loadBranding() {
      try {
        setLoading(true);
        setError('');
        const res = await apiClient.get('/pdf-branding');
        const data = res.data ?? {};
        setBranding(data);
        setForm(data);
      } catch (err: any) {
        setError(err.response?.data?.message || t('settings.branding_load_failed', 'Failed to load branding'));
        // Set defaults
        setBranding({});
        setForm({
          primary_color: '#4F46E5',
          secondary_color: '#7C3AED',
          pdf_header_text: '',
          pdf_footer_text: '',
        });
      } finally {
        setLoading(false);
      }
    }
    loadBranding();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await apiClient.patch('/pdf-branding', form);
      setBranding(form);
      setSuccess(t('settings.branding_saved', 'Branding saved successfully'));
    } catch (err: any) {
      setError(err.response?.data?.message || t('settings.branding_save_failed', 'Failed to save branding'));
    } finally {
      setSaving(false);
    }
  };

  const uploadFile = async (file: File, field: 'logo_url' | 'stamp_url') => {
    const isLogo = field === 'logo_url';
    if (isLogo) setUploadingLogo(true);
    else setUploadingStamp(true);

    try {
      // Try getting a signed upload URL first
      let uploadUrl = '';
      let uploadedUrl = '';

      try {
        const urlRes = await apiClient.post('/pdf-branding/upload-url', {
          filename: file.name,
          content_type: file.type,
          type: isLogo ? 'logo' : 'stamp',
        });
        uploadUrl = urlRes.data.upload_url;
        uploadedUrl = urlRes.data.url;
      } catch {
        // Fallback: upload directly via the branding endpoint as base64
        const base64 = await fileToBase64(file);
        const key = isLogo ? 'logo_url' : 'stamp_url';
        const updated = { ...form, [key]: base64 };
        await apiClient.patch('/pdf-branding', updated);
        setForm(updated);
        setSuccess(t('settings.file_uploaded', 'File uploaded successfully'));
        return;
      }

      // Upload to signed URL
      await fetch(uploadUrl, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type },
      });

      // Save the returned URL
      const key = isLogo ? 'logo_url' : 'stamp_url';
      const updated = { ...form, [key]: uploadedUrl };
      await apiClient.patch('/pdf-branding', updated);
      setForm(updated);
      setSuccess(t('settings.file_uploaded', 'File uploaded successfully'));
    } catch (err: any) {
      setError(err.response?.data?.message || t('settings.upload_failed', 'Upload failed'));
    } finally {
      if (isLogo) setUploadingLogo(false);
      else setUploadingStamp(false);
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadFile(file, 'logo_url');
  };

  const handleStampChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadFile(file, 'stamp_url');
  };

  if (loading) {
    return (
      <PageShell>
        <Breadcrumbs items={[{ label: 'Settings', href: '/dashboard/settings' }, { label: t('settings.branding', 'PDF Branding') }]} />
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-sky-600" />
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <Breadcrumbs items={[{ label: 'Settings', href: '/dashboard/settings' }, { label: t('settings.branding', 'PDF Branding') }]} />
      <PageHeader
        title={t('settings.branding', 'PDF Branding')}
        description={t('settings.branding_desc', 'Customize colors, logo and text for PDF documents')}
        eyebrow={t('settings.workspace_controls', 'Workspace controls')}
        actions={
          <button
            onClick={handleSave}
            disabled={saving}
            className="pro-button-primary flex items-center gap-2"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? t('common.loading_saving', 'Saving...') : t('common.save', 'Save')}
          </button>
        }
      />

      {error && (
        <AlertBanner>
          <span className="inline-flex items-center gap-2"><AlertCircle className="h-4 w-4" />{error}</span>
        </AlertBanner>
      )}
      {success && (
        <AlertBanner tone="info">
          <span className="inline-flex items-center gap-2"><CheckCircle className="h-4 w-4" />{success}</span>
        </AlertBanner>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left column: form fields */}
        <div className="space-y-6">
          {/* Colors */}
          <SectionCard
            title={t('settings.colors', 'Colors')}
            description={t('settings.colors_desc', 'Primary color appears on headers and buttons; secondary on accents')}
            icon={Palette}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {t('settings.primary_color', 'Primary Color')}
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={form.primary_color || '#4F46E5'}
                    onChange={(e) => setForm({ ...form, primary_color: e.target.value })}
                    className="h-10 w-14 cursor-pointer rounded-xl border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-slate-800"
                  />
                  <input
                    type="text"
                    value={form.primary_color || '#4F46E5'}
                    onChange={(e) => setForm({ ...form, primary_color: e.target.value })}
                    className="pro-input flex-1 font-mono text-sm"
                    placeholder="#4F46E5"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {t('settings.secondary_color', 'Secondary Color')}
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={form.secondary_color || '#7C3AED'}
                    onChange={(e) => setForm({ ...form, secondary_color: e.target.value })}
                    className="h-10 w-14 cursor-pointer rounded-xl border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-slate-800"
                  />
                  <input
                    type="text"
                    value={form.secondary_color || '#7C3AED'}
                    onChange={(e) => setForm({ ...form, secondary_color: e.target.value })}
                    className="pro-input flex-1 font-mono text-sm"
                    placeholder="#7C3AED"
                  />
                </div>
              </div>
            </div>
          </SectionCard>

          {/* PDF Text */}
          <SectionCard
            title={t('settings.pdf_text', 'PDF Text')}
            description={t('settings.pdf_text_desc', 'Text displayed in PDF document header and footer')}
            icon={Type}
          >
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {t('settings.pdf_header_text', 'PDF Header Text')}
                </label>
                <input
                  type="text"
                  value={form.pdf_header_text || ''}
                  onChange={(e) => setForm({ ...form, pdf_header_text: e.target.value })}
                  className="pro-input"
                  placeholder={t('settings.pdf_header_placeholder', 'e.g. Tirana Medical Clinic — Confidential')}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {t('settings.pdf_footer_text', 'PDF Footer Text')}
                </label>
                <input
                  type="text"
                  value={form.pdf_footer_text || ''}
                  onChange={(e) => setForm({ ...form, pdf_footer_text: e.target.value })}
                  className="pro-input"
                  placeholder={t('settings.pdf_footer_placeholder', 'e.g. Generated by Kartela.al — page')}
                />
              </div>
            </div>
          </SectionCard>

          {/* Logo Upload */}
          <SectionCard
            title={t('settings.logo_upload', 'Upload Logo')}
            description={t('settings.logo_upload_desc', 'Your clinic logo shown on PDF documents')}
            icon={ImageIcon}
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex-shrink-0">
                {form.logo_url ? (
                  <div className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={form.logo_url}
                      alt="Logo"
                      className="h-20 w-20 rounded-xl border border-slate-200 object-contain bg-white p-2 dark:border-white/10"
                    />
                    <button
                      onClick={() => setForm({ ...form, logo_url: undefined })}
                      className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 shadow-sm hover:text-red-500 dark:border-white/10 dark:bg-slate-800"
                      title="Remove"
                    >
                      ×
                    </button>
                  </div>
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-slate-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-500">
                    <ImageIcon className="h-8 w-8" />
                  </div>
                )}
              </div>
              <div className="flex-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoChange}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingLogo}
                  className="pro-button-secondary flex items-center gap-2"
                >
                  {uploadingLogo ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
                  {uploadingLogo ? t('common.loading', 'Loading...') : t('settings.choose_file', 'Choose file')}
                </button>
                <p className="mt-1.5 text-xs text-slate-400">{t('settings.logo_hint', 'PNG, JPG or SVG — max 2MB')}</p>
              </div>
            </div>
          </SectionCard>

          {/* Stamp Upload */}
          <SectionCard
            title={t('settings.stamp_upload', 'Upload Stamp')}
            description={t('settings.stamp_upload_desc', 'Official clinic stamp for signed documents')}
            icon={Stamp}
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex-shrink-0">
                {form.stamp_url ? (
                  <div className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={form.stamp_url}
                      alt="Stamp"
                      className="h-20 w-20 rounded-xl border border-slate-200 object-contain bg-white p-2 dark:border-white/10"
                    />
                    <button
                      onClick={() => setForm({ ...form, stamp_url: undefined })}
                      className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 shadow-sm hover:text-red-500 dark:border-white/10 dark:bg-slate-800"
                      title="Remove"
                    >
                      ×
                    </button>
                  </div>
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-slate-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-500">
                    <Stamp className="h-8 w-8" />
                  </div>
                )}
              </div>
              <div className="flex-1">
                <input
                  ref={stampInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleStampChange}
                  className="hidden"
                />
                <button
                  onClick={() => stampInputRef.current?.click()}
                  disabled={uploadingStamp}
                  className="pro-button-secondary flex items-center gap-2"
                >
                  {uploadingStamp ? <Loader2 className="h-4 w-4 animate-spin" /> : <Stamp className="h-4 w-4" />}
                  {uploadingStamp ? t('common.loading', 'Loading...') : t('settings.choose_file', 'Choose file')}
                </button>
                <p className="mt-1.5 text-xs text-slate-400">{t('settings.stamp_hint', 'PNG with transparent background — max 2MB')}</p>
              </div>
            </div>
          </SectionCard>
        </div>

        {/* Right column: Live preview */}
        <div className="space-y-6">
          <SectionCard
            title={t('settings.preview', 'Preview')}
            description={t('settings.preview_desc', 'Live preview of your PDF branding')}
          >
            <div className="space-y-4">
              {/* Mini prescription/invoice card mock */}
              <div className="rounded-2xl border-2 overflow-hidden" style={{ borderColor: form.primary_color || '#4F46E5' }}>
                {/* Header */}
                <div
                  className="flex items-center gap-3 px-4 py-3"
                  style={{ backgroundColor: (form.primary_color || '#4F46E5') + '15' }}
                >
                  {form.logo_url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={form.logo_url} alt="Logo" className="h-10 w-10 object-contain" />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg" style={{ backgroundColor: form.primary_color || '#4F46E5' }}>
                      <span className="text-xs font-bold text-white">LOGO</span>
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold" style={{ color: form.primary_color || '#4F46E5' }}>
                      {branding.pdf_header_text || 'Tirana Medical Clinic'}
                    </p>
                    <p className="text-[10px] text-slate-500">{t('settings.preview_confidential', 'Confidential Medical Document')}</p>
                  </div>
                </div>

                {/* Body */}
                <div className="bg-white px-4 py-4 dark:bg-slate-900">
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Patient</p>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">Bledar Hoxha</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Date</p>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">{new Date().toLocaleDateString()}</p>
                    </div>
                  </div>

                  {/* Prescription lines */}
                  <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-white/10">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Prescription</p>
                    {['Amoxicillin 500mg — 1 tablet × 3/day × 5 days', 'Paracetamol 500mg — 1 tablet × 2/day × 3 days'].map((item, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <div className="mt-1 h-1.5 w-1.5 flex-shrink-0 rounded-full" style={{ backgroundColor: form.secondary_color || '#7C3AED' }} />
                        <p className="text-xs text-slate-700 dark:text-slate-300">{item}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Footer */}
                <div
                  className="flex items-center justify-between px-4 py-2"
                  style={{ backgroundColor: (form.secondary_color || '#7C3AED') + '10', borderTop: `1px solid ${form.secondary_color || '#7C3AED'}30` }}
                >
                  <p className="text-[10px] text-slate-500">{form.pdf_footer_text || 'Generated by Kartela.al'}</p>
                  {form.stamp_url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={form.stamp_url} alt="Stamp" className="h-8 w-8 object-contain opacity-70" />
                  ) : (
                    <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-dashed opacity-40" style={{ borderColor: form.secondary_color || '#7C3AED' }}>
                      <Stamp className="h-4 w-4" style={{ color: form.secondary_color || '#7C3AED' }} />
                    </div>
                  )}
                </div>
              </div>

              {/* Color swatches */}
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5">
                <div className="flex items-center gap-1.5">
                  <div className="h-4 w-4 rounded-md shadow-sm" style={{ backgroundColor: form.primary_color || '#4F46E5' }} />
                  <span className="text-[10px] font-mono text-slate-500">{form.primary_color || '#4F46E5'}</span>
                </div>
                <div className="h-4 w-px bg-slate-200 dark:bg-white/10" />
                <div className="flex items-center gap-1.5">
                  <div className="h-4 w-4 rounded-md shadow-sm" style={{ backgroundColor: form.secondary_color || '#7C3AED' }} />
                  <span className="text-[10px] font-mono text-slate-500">{form.secondary_color || '#7C3AED'}</span>
                </div>
              </div>
            </div>
          </SectionCard>
        </div>
      </div>
    </PageShell>
  );
}
