'use client';

import { useEffect, useState, FormEvent, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { useSessionStore } from '@/store/use-session-store';
import {
  AlertCircle, Building2, CheckCircle, Eye, Loader2, Palette,
  Pencil, PlugZap, Printer, Save, Shield, Upload, X, XCircle,
  Bell, Mail, MessageSquare, Smartphone
} from 'lucide-react';
import Breadcrumbs from '@/components/ui/breadcrumbs';
import { AlertBanner, PageHeader, PageShell, SectionCard } from '@/components/dashboard/pro-shell';
import Modal from '@/components/ui/modal';

type PaperFormat = 'A4' | 'A5' | 'THERMAL_80MM';

interface NotificationPrefs {
  appointment_reminder: { in_app: boolean; email: boolean; sms: boolean };
  lab_results: { in_app: boolean; email: boolean; sms: boolean };
  prescriptions: { in_app: boolean; email: boolean; sms: boolean };
  billing: { in_app: boolean; email: boolean; sms: boolean };
  system: { in_app: boolean; email: boolean; sms: boolean };
}

export default function SettingsPage() {
  const { t } = useTranslation();
  const { user } = useSessionStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [tenant, setTenant] = useState<any>(null);
  const [integrations, setIntegrations] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Clinic profile editing
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: '', email: '', phone: '', address: '' });
  const [profileSaved, setProfileSaved] = useState(false);

  // PDF branding
  const [editingBranding, setEditingBranding] = useState(false);
  const [brandingForm, setBrandingForm] = useState({
    primary_color: '#0891B2',
    secondary_color: '#F0F9FF',
    tagline: '',
    footer_text: '',
  });
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [brandingSaved, setBrandingSaved] = useState(false);

  // Password / MFA
  const [passwordForm, setPasswordForm] = useState({ oldPassword: '', newPassword: '' });
  const [passwordMsg, setPasswordMsg] = useState('');
  const [mfaSetup, setMfaSetup] = useState<{ secret?: string; otpauthUrl?: string } | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaMsg, setMfaMsg] = useState('');

  // Notification preferences
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs | null>(null);
  const [notifSaved, setNotifSaved] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);

  useEffect(() => {
    async function loadSettings() {
      try {
        setLoading(true);
        setError('');
        const tenantRes = await apiClient.get('/tenant');
        const t = tenantRes.data;
        setTenant(t);
        setProfileForm({
          name: t.name || '',
          email: t.clinic_email || t.email || '',
          phone: t.clinic_phone || t.phone || '',
          address: t.clinic_address || t.address || '',
        });
        if (t.pdf_branding) {
          const b = typeof t.pdf_branding === 'string' ? JSON.parse(t.pdf_branding) : t.pdf_branding;
          setBrandingForm({
            primary_color: b.primary_color || '#0891B2',
            secondary_color: b.secondary_color || '#F0F9FF',
            tagline: b.tagline || '',
            footer_text: b.footer_text || '',
          });
          if (b.logo_url) setLogoPreview(b.logo_url);
        }

        try {
          const notifRes = await apiClient.get('/notifications/stats');
          void notifRes;
        } catch { /* optional */ }
        try {
          const prefsRes = await apiClient.get('/notifications/current-user/preferences');
          if (prefsRes.data) {
            const raw = prefsRes.data;
            setNotifPrefs({
              appointment_reminder: { in_app: raw.in_app_reminders ?? true, email: raw.email_reminders ?? true, sms: raw.sms_reminders ?? false },
              lab_results: { in_app: raw.lab_in_app ?? true, email: raw.lab_email ?? true, sms: raw.lab_sms ?? false },
              prescriptions: { in_app: true, email: true, sms: false },
              billing: { in_app: true, email: true, sms: false },
              system: { in_app: raw.marketing ?? false, email: raw.marketing ?? false, sms: false },
            });
          }
        } catch {
          setNotifPrefs({
            appointment_reminder: { in_app: true, email: true, sms: false },
            lab_results: { in_app: true, email: true, sms: false },
            prescriptions: { in_app: true, email: true, sms: false },
            billing: { in_app: true, email: true, sms: false },
            system: { in_app: false, email: false, sms: false },
          });
        }

        try {
          const integrationsRes = await apiClient.get('/integrations/status');
          setIntegrations(integrationsRes.data);
        } catch {
          setIntegrations({});
        }
      } catch (err: any) {
        setError(err.response?.data?.message || t('settings.settings_load_failed'));
      } finally {
        setLoading(false);
      }
    }
    loadSettings();
  }, []);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setProfileSaved(false);
    setError('');
    try {
      await apiClient.patch('/tenant', {
        name: profileForm.name,
        clinic_email: profileForm.email,
        clinic_phone: profileForm.phone,
        clinic_address: profileForm.address,
      });
      const res = await apiClient.get('/tenant');
      setTenant(res.data);
      setEditingProfile(false);
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      setLogoPreview(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveBranding = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setBrandingSaved(false);
    setError('');
    try {
      await apiClient.patch('/tenant', {
        pdf_branding: {
          logo_url: logoPreview,
          primary_color: brandingForm.primary_color,
          secondary_color: brandingForm.secondary_color,
          tagline: brandingForm.tagline,
          footer_text: brandingForm.footer_text,
        },
      });
      setEditingBranding(false);
      setBrandingSaved(true);
      setTimeout(() => setBrandingSaved(false), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save branding');
    } finally {
      setSaving(false);
    }
  };

  const handlePaperChange = async (paper: PaperFormat) => {
    try {
      await apiClient.patch('/tenant', { preferred_paper: paper });
      setTenant((prev: any) => ({ ...prev, preferred_paper: paper }));
    } catch { /* silent */ }
  };

  const handleSaveNotifPrefs = async () => {
    if (!notifPrefs) return;
    setNotifLoading(true);
    setNotifSaved(false);
    try {
      await apiClient.patch('/notifications/current-user/preferences', {
        in_app_reminders: notifPrefs.appointment_reminder.in_app,
        email_reminders: notifPrefs.appointment_reminder.email,
        sms_reminders: notifPrefs.appointment_reminder.sms,
        lab_in_app: notifPrefs.lab_results.in_app,
        lab_email: notifPrefs.lab_results.email,
        lab_sms: notifPrefs.lab_results.sms,
        marketing: notifPrefs.system.in_app,
      });
      setNotifSaved(true);
      setTimeout(() => setNotifSaved(false), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save preferences');
    } finally {
      setNotifLoading(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordMsg('');
    try {
      await apiClient.post('/auth/change-password', passwordForm);
      setPasswordMsg(t('settings.password_changed'));
      setPasswordForm({ oldPassword: '', newPassword: '' });
    } catch (err: any) {
      setPasswordMsg(err.response?.data?.message || t('settings.password_change_failed'));
    }
  };

  const handleMfaSetup = async () => {
    setMfaMsg('');
    try {
      const res = await apiClient.post('/auth/mfa/setup');
      setMfaSetup(res.data);
    } catch (err: any) {
      setMfaMsg(err.response?.data?.message || t('settings.mfa_setup_failed'));
    }
  };

  const handleMfaEnable = async () => {
    setMfaMsg('');
    try {
      await apiClient.post('/auth/mfa/enable', { code: mfaCode });
      setMfaMsg(t('settings.mfa_enabled_success'));
      setMfaSetup(null);
      setMfaCode('');
    } catch (err: any) {
      setMfaMsg(err.response?.data?.message || t('settings.mfa_invalid_code'));
    }
  };

  const handleMfaDisable = async () => {
    setMfaMsg('');
    try {
      await apiClient.post('/auth/mfa/disable');
      setMfaMsg(t('settings.mfa_disabled'));
    } catch (err: any) {
      setMfaMsg(err.response?.data?.message || t('settings.mfa_disable_failed'));
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-sky-600" />
      </div>
    );
  }

  const PAPER_OPTIONS: { key: PaperFormat; label: string; description: string }[] = [
    { key: 'A4', label: 'A4', description: t('settings.paper_a4_desc') },
    { key: 'A5', label: 'A5', description: t('settings.paper_a5_desc') },
    { key: 'THERMAL_80MM', label: 'Thermal 80mm', description: t('settings.paper_thermal_desc') },
  ];

  const CHANNEL_ICONS = { in_app: Bell, email: Mail, sms: MessageSquare };

  const NOTIF_TYPES = [
    { key: 'appointment_reminder', label: t('settings.notif_appointment_reminder') },
    { key: 'lab_results', label: t('settings.notif_lab_results') },
    { key: 'prescriptions', label: t('settings.notif_prescriptions') },
    { key: 'billing', label: t('settings.notif_billing') },
    { key: 'system', label: t('settings.notif_system') },
  ] as const;

  return (
    <PageShell>
      <Breadcrumbs items={[{ label: t('settings.title', 'Cilësimet') }]} />
      <PageHeader
        title={t('settings.title')}
        description={t('settings.subtitle')}
        eyebrow={t('settings.workspace_controls')}
      />

      {error && (
        <AlertBanner>
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4" />{error}
          </span>
        </AlertBanner>
      )}

      {profileSaved && (
        <AlertBanner variant="success">
          <CheckCircle className="h-4 w-4" />{t('settings.profile_saved')}
        </AlertBanner>
      )}

      {brandingSaved && (
        <AlertBanner variant="success">
          <CheckCircle className="h-4 w-4" />{t('settings.branding_saved')}
        </AlertBanner>
      )}

      {/* ── Clinic Profile ── */}
      <SectionCard>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-200">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                {t('settings.clinic_info')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{tenant?.name}</p>
            </div>
          </div>
          {!editingProfile && (
            <button
              onClick={() => setEditingProfile(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Pencil className="h-3.5 w-3.5" />
              {t('settings.edit_profile')}
            </button>
          )}
        </div>

        {editingProfile ? (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {t('settings.clinic_name')}
                </label>
                <input
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  className="pro-input w-full"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {t('settings.clinic_email')}
                </label>
                <input
                  type="email"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                  className="pro-input w-full"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {t('settings.clinic_phone')}
                </label>
                <input
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  className="pro-input w-full"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {t('settings.clinic_address')}
                </label>
                <input
                  value={profileForm.address}
                  onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                  className="pro-input w-full"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button type="submit" disabled={saving} className="pro-button-primary inline-flex items-center gap-2">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {t('settings.save_profile')}
              </button>
              <button type="button" onClick={() => setEditingProfile(false)} className="pro-button-secondary">
                <X className="h-4 w-4 mr-1" />Anulo
              </button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
            <InfoRow label={t('settings.clinic_name')} value={tenant?.name || t('settings.not_configured')} />
            <InfoRow label={t('settings.clinic_email')} value={tenant?.clinic_email || tenant?.email || t('settings.not_configured')} />
            <InfoRow label={t('settings.clinic_phone')} value={tenant?.clinic_phone || t('settings.not_configured')} />
            <InfoRow label={t('settings.clinic_address')} value={tenant?.clinic_address || t('settings.not_configured')} />
            {tenant?.fiscal_code && <InfoRow label={t('settings.clinic_nipt')} value={tenant.fiscal_code} />}
          </div>
        )}
      </SectionCard>

      {/* ── PDF Branding ── */}
      <SectionCard>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-400/20 dark:bg-violet-400/10 dark:text-violet-200">
              <Palette className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                {t('settings.branding_title')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('settings.branding_subtitle')}</p>
            </div>
          </div>
          {!editingBranding && (
            <button
              onClick={() => setEditingBranding(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Pencil className="h-3.5 w-3.5" />
              Modifiko
            </button>
          )}
        </div>

        {editingBranding ? (
          <form onSubmit={handleSaveBranding} className="space-y-5">
            {/* Logo */}
            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Logo (PNG / JPG — do max 2MB)
              </label>
              <div className="flex items-center gap-4">
                {logoPreview ? (
                  <div className="relative shrink-0">
                    <img src={logoPreview} alt="Logo" className="h-20 w-auto rounded-xl border border-slate-200 object-contain bg-white p-1" />
                    <button
                      type="button"
                      onClick={() => { setLogoPreview(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                      className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-white shadow"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-xl border-2 border-dashed border-slate-300 text-slate-400">
                    <Upload className="h-6 w-6" />
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="pro-button-secondary inline-flex items-center gap-2 text-xs"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {logoPreview ? t('settings.logo_change') : t('settings.logo_upload')}
                </button>
              </div>
            </div>

            {/* Colors */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {t('settings.primary_color')}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={brandingForm.primary_color}
                    onChange={(e) => setBrandingForm({ ...brandingForm, primary_color: e.target.value })}
                    className="h-10 w-16 cursor-pointer rounded-lg border border-slate-200 bg-transparent p-1"
                  />
                  <input
                    value={brandingForm.primary_color}
                    onChange={(e) => setBrandingForm({ ...brandingForm, primary_color: e.target.value })}
                    className="pro-input flex-1"
                    pattern="^#[0-9A-Fa-f]{6}"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {t('settings.secondary_color')}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={brandingForm.secondary_color}
                    onChange={(e) => setBrandingForm({ ...brandingForm, secondary_color: e.target.value })}
                    className="h-10 w-16 cursor-pointer rounded-lg border border-slate-200 bg-transparent p-1"
                  />
                  <input
                    value={brandingForm.secondary_color}
                    onChange={(e) => setBrandingForm({ ...brandingForm, secondary_color: e.target.value })}
                    className="pro-input flex-1"
                    pattern="^#[0-9A-Fa-f]{6}"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {t('settings.tagline')}
                </label>
                <input
                  value={brandingForm.tagline}
                  onChange={(e) => setBrandingForm({ ...brandingForm, tagline: e.target.value })}
                  placeholder="Kujdesi shëndetësor që vlen"
                  className="pro-input w-full"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  {t('settings.footer_text')}
                </label>
                <input
                  value={brandingForm.footer_text}
                  onChange={(e) => setBrandingForm({ ...brandingForm, footer_text: e.target.value })}
                  placeholder="Të gjitha të drejtat e rezervuara"
                  className="pro-input w-full"
                />
              </div>
            </div>

            <div className="flex gap-2">
              <button type="submit" disabled={saving} className="pro-button-primary inline-flex items-center gap-2">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {t('settings.saving')}
              </button>
              <button type="button" onClick={() => setEditingBranding(false)} className="pro-button-secondary">
                <X className="h-4 w-4 mr-1" />Anulo
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-6">
              {logoPreview ? (
                <img src={logoPreview} alt="Logo" className="h-16 w-auto rounded-xl border border-slate-200 object-contain bg-white p-1" />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-dashed border-slate-300 text-slate-400">
                  <Upload className="h-6 w-6" />
                </div>
              )}
              <div className="space-y-1.5">
                <div className="flex items-center gap-3">
                  <div className="h-6 w-6 rounded border" style={{ backgroundColor: brandingForm.primary_color }} />
                  <span className="text-xs font-mono text-slate-500">{brandingForm.primary_color}</span>
                  <span className="text-xs text-slate-400">{t('settings.primary_color')}</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="h-6 w-6 rounded border" style={{ backgroundColor: brandingForm.secondary_color }} />
                  <span className="text-xs font-mono text-slate-500">{brandingForm.secondary_color}</span>
                  <span className="text-xs text-slate-400">{t('settings.secondary_color')}</span>
                </div>
              </div>
            </div>
            {brandingForm.tagline && (
              <p className="text-xs italic text-slate-500 border-l-2 border-sky-400 pl-3">{brandingForm.tagline}</p>
            )}
          </div>
        )}
      </SectionCard>

      {/* ── Paper Format ── */}
      <SectionCard>
        <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-1">
          <Printer className="h-4 w-4 text-sky-600" />
          {t('settings.printer_title')}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          {t('settings.printer_subtitle')}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {PAPER_OPTIONS.map((option) => {
            const isSelected = tenant?.preferred_paper === option.key;
            return (
              <button
                key={option.key}
                onClick={() => handlePaperChange(option.key)}
                className={`
                  p-4 rounded-xl border-2 text-left transition-all duration-200
                  ${isSelected
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/20 shadow-sm'
                    : 'border-slate-200 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
                  }
                `}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-sm font-bold ${isSelected ? 'text-sky-600 dark:text-sky-400' : 'text-slate-700 dark:text-slate-200'}`}>
                    {option.label}
                  </span>
                  {isSelected && <CheckCircle className="w-4 h-4 text-sky-500" />}
                </div>
                <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-tight">
                  {option.description}
                </p>
              </button>
            );
          })}
        </div>
      </SectionCard>

      {/* ── Notification Preferences ── */}
      {notifPrefs && (
        <SectionCard>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200">
                <Bell className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  {t('settings.notifications_title')}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{t('settings.notifications_subtitle')}</p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {/* Channel header */}
            <div className="grid grid-cols-4 gap-2 pl-28 text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
              <span className="flex items-center gap-1"><Bell className="h-3 w-3" />{t('settings.in_app_channel')}</span>
              <span className="flex items-center gap-1"><Mail className="h-3 w-3" />{t('settings.email_channel')}</span>
              <span className="flex items-center gap-1"><Smartphone className="h-3 w-3" />{t('settings.sms_channel')}</span>
            </div>

            {NOTIF_TYPES.map(({ key, label }) => {
              const prefs = notifPrefs[key];
              return (
                <div key={key} className="grid grid-cols-4 items-center gap-2 text-sm">
                  <span className="font-medium text-slate-700 dark:text-slate-200 text-xs">{label}</span>
                  {(['in_app', 'email', 'sms'] as const).map((channel) => {
                    const Icon = CHANNEL_ICONS[channel];
                    const checked = prefs[channel];
                    return (
                      <div key={channel} className="flex justify-center">
                        <button
                          type="button"
                          onClick={() => setNotifPrefs((prev) => prev ? {
                            ...prev,
                            [key]: { ...prev[key], [channel]: !prev[key][channel] }
                          } : prev)}
                          className={`
                            flex h-8 w-8 items-center justify-center rounded-lg border-2 transition-all
                            ${checked
                              ? 'border-sky-500 bg-sky-50 text-sky-600 dark:bg-sky-950/20 dark:text-sky-400'
                              : 'border-slate-200 text-slate-300 dark:border-white/10 dark:text-white/20'
                            }
                          `}
                          aria-label={`${label} - ${channel}`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex items-center gap-3">
            <button
              onClick={handleSaveNotifPrefs}
              disabled={notifLoading}
              className="pro-button-primary inline-flex items-center gap-2"
            >
              {notifLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {t('settings.saving')}
            </button>
            {notifSaved && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                <CheckCircle className="h-3.5 w-3.5" />{t('settings.notifications_saved')}
              </span>
            )}
          </div>
        </SectionCard>
      )}

      {/* ── Security ── */}
      <SectionCard>
        <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-4">
          <Shield className="h-4 w-4 text-sky-600" />
          {t('settings.security_title')}
        </h2>
        <form onSubmit={handleChangePassword} className="grid gap-3 max-w-md">
          <input
            type="password"
            placeholder={t('settings.current_password')}
            value={passwordForm.oldPassword}
            onChange={(e) => setPasswordForm({ ...passwordForm, oldPassword: e.target.value })}
            className="pro-input"
            required
          />
          <input
            type="password"
            placeholder={t('settings.new_password')}
            minLength={8}
            value={passwordForm.newPassword}
            onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
            className="pro-input"
            required
          />
          <button type="submit" className="pro-button-primary w-fit">{t('settings.change_password_btn')}</button>
          {passwordMsg && <p className="text-xs text-slate-500 dark:text-slate-400">{passwordMsg}</p>}
        </form>

        <div className="mt-6 border-t border-slate-100 pt-4">
          <p className="text-sm font-medium text-slate-900 dark:text-white mb-2">{t('settings.mfa_title')}</p>
          <div className="flex flex-wrap gap-2">
            <button onClick={handleMfaSetup} className="pro-button-secondary">{t('settings.mfa_setup_btn')}</button>
            <button onClick={handleMfaDisable} className="pro-button-secondary">{t('settings.mfa_disable_btn')}</button>
          </div>
          {mfaSetup?.secret && (
            <div className="mt-3 space-y-4">
              <p className="text-sm text-slate-500 dark:text-slate-400">Scan this QR code with your authenticator app:</p>
              {mfaSetup.otpauthUrl && (
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(mfaSetup.otpauthUrl)}`}
                  alt="MFA QR Code"
                  className="rounded-lg border border-slate-200 dark:border-slate-700"
                />
              )}
              <div className="flex items-center gap-2">
                <code className="flex-1 bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded text-sm font-mono select-all">
                  {mfaSetup.secret}
                </code>
                <button
                  onClick={() => navigator.clipboard.writeText(mfaSetup.secret || '')}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  Copy
                </button>
              </div>
              <div className="space-y-1.5">
                <input
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder={t('settings.mfa_code_placeholder')}
                  className="pro-input"
                  maxLength={6}
                />
                <button onClick={handleMfaEnable} className="pro-button-primary bg-emerald-600 hover:bg-emerald-500">
                  {t('settings.mfa_enable_btn', 'Enable MFA')}
                </button>
              </div>
            </div>
          )}
          {mfaMsg && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{mfaMsg}</p>}
          {user && <p className="mt-2 text-xs text-slate-400">{t('settings.signed_in_as', { email: user.email, role: user.role })}</p>}
        </div>
      </SectionCard>

      {/* ── Integrations ── */}
      {Object.keys(integrations).length > 0 && (
        <SectionCard className="p-0">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white">
              <PlugZap className="h-4 w-4 text-sky-600" />
              {t('settings.integration_title')}
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {Object.entries(integrations).map(([name, status]: [string, any]) => (
              <div key={name} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold capitalize text-slate-900 dark:text-white">{name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t('settings.integration_provider')}: {status.provider}</p>
                </div>
                <span className={`inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${status.ready ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-200' : 'bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-200'}`}>
                  {status.ready ? <CheckCircle className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                  {status.ready ? t('settings.integration_ready') : t('settings.integration_needs_creds')}
                </span>
              </div>
            ))}
          </div>
        </SectionCard>
      )}
    </PageShell>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-0.5">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="text-sm text-slate-800 dark:text-slate-100">{value}</p>
    </div>
  );
}
