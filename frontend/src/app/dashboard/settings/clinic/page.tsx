'use client';

import { useEffect, useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Building2,
  CheckCircle,
  Crown,
  Globe,
  ImageIcon,
  Loader2,
  MapPin,
  Phone,
  Save,
} from 'lucide-react';
import { PageShell, PageHeader, SectionCard, AlertBanner } from '@/components/dashboard/pro-shell';
import Breadcrumbs from '@/components/ui/breadcrumbs';
import apiClient from '@/lib/api-client';
import { useSessionStore } from '@/store/use-session-store';

interface TenantData {
  id?: number;
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  website?: string;
  description?: string;
  logo_url?: string;
  opening_hours?: string;
  preferred_paper?: string;
  subscription_plan?: string;
  plan_tier?: string;
  plan_expires_at?: string;
  [key: string]: any;
}

export default function ClinicProfilePage() {
  const { t } = useTranslation();
  const { user } = useSessionStore();
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [tenant, setTenant] = useState<TenantData | null>(null);
  const [form, setForm] = useState<TenantData>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    async function loadTenant() {
      try {
        setLoading(true);
        setError('');
        const res = await apiClient.get('/tenant');
        const data = res.data ?? {};
        setTenant(data);
        setForm(data);
      } catch (err: any) {
        setError(err.response?.data?.message || t('settings.clinic_load_failed', 'Failed to load clinic profile'));
      } finally {
        setLoading(false);
      }
    }
    loadTenant();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      // Strip read-only fields before PATCH
      const { id, subscription_plan, plan_tier, plan_expires_at, preferred_paper, ...profileFields } = form;
      await apiClient.patch('/tenant', profileFields);
      setTenant(profileFields as TenantData);
      setSuccess(t('settings.clinic_saved', 'Profile updated successfully'));
    } catch (err: any) {
      setError(err.response?.data?.message || t('settings.clinic_save_failed', 'Failed to update clinic profile'));
    } finally {
      setSaving(false);
    }
  };

  const uploadLogo = async (file: File) => {
    setUploadingLogo(true);
    try {
      let uploadedUrl = '';
      let uploadUrl = '';

      try {
        const urlRes = await apiClient.post('/tenant/upload-url', {
          filename: file.name,
          content_type: file.type,
          type: 'logo',
        });
        uploadUrl = urlRes.data.upload_url;
        uploadedUrl = urlRes.data.url;
      } catch {
        // Fallback: base64
        const base64 = await fileToBase64(file);
        const updated = { ...form, logo_url: base64 };
        await apiClient.patch('/tenant', { logo_url: base64 });
        setForm(updated);
        setSuccess(t('settings.file_uploaded', 'Logo uploaded successfully'));
        return;
      }

      await fetch(uploadUrl, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type },
      });

      const updated = { ...form, logo_url: uploadedUrl };
      await apiClient.patch('/tenant', { logo_url: uploadedUrl });
      setForm(updated);
      setSuccess(t('settings.file_uploaded', 'Logo uploaded successfully'));
    } catch (err: any) {
      setError(err.response?.data?.message || t('settings.upload_failed', 'Upload failed'));
    } finally {
      setUploadingLogo(false);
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
    if (file) uploadLogo(file);
  };

  const getPlanLabel = (plan?: string) => {
    const planMap: Record<string, string> = {
      FREE: t('register.plan_free', 'Free'),
      BASIC: t('register.plan_basic', 'Basic'),
      PREMIUM: t('register.plan_premium', 'Premium'),
      ENTERPRISE: t('register.plan_enterprise', 'Enterprise'),
    };
    return plan ? planMap[plan.toUpperCase()] || plan : t('settings.no_plan', 'No plan');
  };

  if (loading) {
    return (
      <PageShell>
        <Breadcrumbs items={[{ label: 'Settings', href: '/dashboard/settings' }, { label: t('settings.clinic_profile', 'Clinic Profile') }]} />
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-sky-600" />
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <Breadcrumbs items={[{ label: 'Settings', href: '/dashboard/settings' }, { label: t('settings.clinic_profile', 'Clinic Profile') }]} />
      <PageHeader
        title={t('settings.clinic_profile', 'Clinic Profile')}
        description={t('settings.clinic_profile_desc', 'Update clinic information')}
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

      {/* Subscription Plan Banner */}
      {tenant?.subscription_plan && (
        <div className="rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 px-5 py-4 dark:border-amber-400/20 dark:from-amber-950/20 dark:to-orange-950/20">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200">
                <Crown className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {t('settings.subscription_plan', 'Subscription Plan')}: {getPlanLabel(tenant.subscription_plan)}
                </p>
                {tenant.plan_expires_at && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t('settings.expires_at', 'Expires')}: {new Date(tenant.plan_expires_at).toLocaleDateString()}
                  </p>
                )}
              </div>
            </div>
            <a
              href="/dashboard/subscription"
              className="pro-button-secondary text-xs"
            >
              {t('settings.manage_subscription', 'Manage Subscription')}
            </a>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Logo */}
        <div>
          <SectionCard
            title={t('settings.clinic_logo', 'Clinic Logo')}
            description={t('settings.clinic_logo_desc', 'Your clinic logo shown across the platform')}
            icon={ImageIcon}
          >
            <div className="flex flex-col items-center gap-4">
              <div className="relative">
                {form.logo_url ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={form.logo_url}
                      alt="Clinic Logo"
                      className="h-32 w-32 rounded-2xl border border-slate-200 object-contain bg-white p-3 shadow-sm dark:border-white/10"
                    />
                    <button
                      onClick={() => setForm({ ...form, logo_url: undefined })}
                      className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 shadow-sm hover:text-red-500 dark:border-white/10 dark:bg-slate-800"
                      title="Remove logo"
                    >
                      ×
                    </button>
                  </>
                ) : (
                  <div className="flex h-32 w-32 items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 text-slate-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-500">
                    <Building2 className="h-12 w-12" />
                  </div>
                )}
              </div>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoChange}
                className="hidden"
              />
              <button
                onClick={() => logoInputRef.current?.click()}
                disabled={uploadingLogo}
                className="pro-button-secondary flex items-center gap-2 text-sm"
              >
                {uploadingLogo ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
                {uploadingLogo ? t('common.loading', 'Loading...') : t('settings.change_logo', 'Change logo')}
              </button>
              <p className="text-xs text-slate-400 text-center">{t('settings.logo_hint', 'PNG, JPG or SVG — max 2MB')}</p>
            </div>
          </SectionCard>
        </div>

        {/* Right: Form fields */}
        <div className="space-y-6 lg:col-span-2">
          {/* Basic Info */}
          <SectionCard
            title={t('settings.basic_info', 'Basic Information')}
            description={t('settings.basic_info_desc', 'Core details about your clinic')}
            icon={Building2}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {t('settings.clinic_name', 'Clinic Name')} *
                </label>
                <input
                  type="text"
                  value={form.name || ''}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="pro-input"
                  placeholder={t('settings.clinic_name_placeholder', 'e.g. Tirana Medical Clinic')}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {t('settings.phone', 'Phone')}
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute inset-y-0 left-0 flex h-full items-center pl-3 text-slate-400" />
                  <input
                    type="tel"
                    value={form.phone || ''}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="pro-input pl-10"
                    placeholder="+355 69 123 4567"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {t('settings.email', 'Email')}
                </label>
                <div className="relative">
                  <Globe className="pointer-events-none absolute inset-y-0 left-0 flex h-full items-center pl-3 text-slate-400" />
                  <input
                    type="email"
                    value={form.email || ''}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="pro-input pl-10"
                    placeholder="info@clinic.com"
                  />
                </div>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {t('settings.address', 'Address')}
                </label>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute inset-y-0 left-0 flex h-full items-center pl-3 text-slate-400" />
                  <input
                    type="text"
                    value={form.address || ''}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="pro-input pl-10"
                    placeholder={t('settings.address_placeholder', 'Rruga e Dëshmorëve, Tiranë, Shqipëri')}
                  />
                </div>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {t('settings.website', 'Website')}
                </label>
                <input
                  type="url"
                  value={form.website || ''}
                  onChange={(e) => setForm({ ...form, website: e.target.value })}
                  className="pro-input"
                  placeholder="https://www.clinic.com"
                />
              </div>
            </div>
          </SectionCard>

          {/* Additional Info */}
          <SectionCard
            title={t('settings.additional_info', 'Additional Information')}
            description={t('settings.additional_info_desc', 'Optional details about your clinic')}
          >
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {t('settings.description', 'Description')}
                </label>
                <textarea
                  value={form.description || ''}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="pro-input min-h-[100px] resize-y"
                  placeholder={t('settings.description_placeholder', 'A brief description of your clinic, specialties, and services...')}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {t('settings.opening_hours', 'Opening Hours')}
                </label>
                <textarea
                  value={form.opening_hours || ''}
                  onChange={(e) => setForm({ ...form, opening_hours: e.target.value })}
                  className="pro-input min-h-[80px] resize-y"
                  placeholder={t('settings.opening_hours_placeholder', 'Mon-Fri: 08:00 - 18:00\nSat: 09:00 - 14:00\nSun: Closed')}
                />
              </div>
            </div>
          </SectionCard>
        </div>
      </div>
    </PageShell>
  );
}
