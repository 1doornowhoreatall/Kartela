'use client';

import { useEffect, useState, FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { useSessionStore } from '@/store/use-session-store';
import { AlertCircle, Building2, CheckCircle, Loader2, PlugZap, Printer, Save, Shield, XCircle } from 'lucide-react';
import Breadcrumbs from '@/components/ui/breadcrumbs';
import { AlertBanner, PageHeader, PageShell, SectionCard } from '@/components/dashboard/pro-shell';

export default function SettingsPage() {
 const { t } = useTranslation();
 const { user } = useSessionStore();
 const [tenant, setTenant] = useState<any>(null);
 const [integrations, setIntegrations] = useState<Record<string, any>>({});
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState('');

 // Per-section save states
 const [sectionSaving, setSectionSaving] = useState<Record<string, boolean>>({ printer: false, password: false, mfa: false });
 const [sectionSaved, setSectionSaved] = useState<Record<string, boolean>>({ printer: false, password: false, mfa: false });
 const [sectionError, setSectionError] = useState<Record<string, string>>({ printer: '', password: '', mfa: '' });

 const setSectionState = (section: string, update: Partial<{ saving: boolean; saved: boolean; error: string }>) => {
   if ('saving' in update) setSectionSaving(prev => ({ ...prev, [section]: update.saving! }));
   if ('saved' in update) setSectionSaved(prev => ({ ...prev, [section]: update.saved! }));
   if ('error' in update) setSectionError(prev => ({ ...prev, [section]: update.error! }));
 };

 const [passwordForm, setPasswordForm] = useState({ oldPassword: '', newPassword: '' });
 const [passwordMsg, setPasswordMsg] = useState('');
 const [mfaSetup, setMfaSetup] = useState<{ secret?: string; otpauthUrl?: string } | null>(null);
 const [mfaCode, setMfaCode] = useState('');
 const [mfaMsg, setMfaMsg] = useState('');

 useEffect(() => {
 async function loadSettings() {
 try {
 setLoading(true);
 setError('');
 const tenantRes = await apiClient.get('/tenant');
 setTenant(tenantRes.data);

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

 const handleChangePassword = async (e: FormEvent) => {
 e.preventDefault();
 setSectionState('password', { saving: true, saved: false, error: '' });
 setPasswordMsg('');
 try {
 await apiClient.post('/auth/change-password', passwordForm);
 setPasswordMsg(t('settings.password_changed'));
 setPasswordForm({ oldPassword: '', newPassword: '' });
 setSectionState('password', { saving: false, saved: true });
 } catch (err: any) {
 const msg = err.response?.data?.message || t('settings.password_change_failed');
 setPasswordMsg(msg);
 setSectionState('password', { saving: false, error: msg });
 }
 };

 const handleMfaSetup = async () => {
 setMfaMsg('');
 setSectionState('mfa', { saving: true, saved: false, error: '' });
 try {
 const res = await apiClient.post('/auth/mfa/setup');
 setMfaSetup(res.data);
 setSectionState('mfa', { saving: false });
 } catch (err: any) {
 const msg = err.response?.data?.message || t('settings.mfa_setup_failed');
 setMfaMsg(msg);
 setSectionState('mfa', { saving: false, error: msg });
 }
 };

 const handleMfaEnable = async () => {
 setMfaMsg('');
 setSectionState('mfa', { saving: true, saved: false, error: '' });
 try {
 await apiClient.post('/auth/mfa/enable', { code: mfaCode });
 setMfaMsg(t('settings.mfa_enabled_success'));
 setMfaSetup(null);
 setMfaCode('');
 setSectionState('mfa', { saving: false, saved: true });
 } catch (err: any) {
 const msg = err.response?.data?.message || t('settings.mfa_invalid_code');
 setMfaMsg(msg);
 setSectionState('mfa', { saving: false, error: msg });
 }
 };

 const handleMfaDisable = async () => {
 setMfaMsg('');
 setSectionState('mfa', { saving: true, saved: false, error: '' });
 try {
 await apiClient.post('/auth/mfa/disable');
 setMfaMsg(t('settings.mfa_disabled'));
 setSectionState('mfa', { saving: false, saved: true });
 } catch (err: any) {
 const msg = err.response?.data?.message || t('settings.mfa_disable_failed');
 setMfaMsg(msg);
 setSectionState('mfa', { saving: false, error: msg });
 }
 };

 if (loading) {
 return (
 <div className="flex h-64 items-center justify-center">
 <Loader2 className="h-8 w-8 animate-spin text-sky-600" />
 </div>
 );
 }

 return (
 <PageShell>
 <Breadcrumbs items={[{label: 'Settings'}]} />
 <PageHeader
 title={t('settings.title')}
 description={t('settings.subtitle')}
 eyebrow={t('settings.workspace_controls', 'Workspace controls')}
 />

 {error && (
 <AlertBanner>
 <span className="inline-flex items-center gap-2"><AlertCircle className="h-4 w-4" />{error}</span>
 </AlertBanner>
 )}

 {tenant && (
   <>
   <SectionCard>
    <div className="flex items-center gap-3">
     <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-200">
      <Building2 className="h-5 w-5" />
     </div>
     <div>
      <h2 className="font-bold text-slate-900 dark:text-white ">{tenant.name}</h2>
      <p className="text-xs text-slate-500 dark:text-slate-400">{tenant.email} · NIPT: {tenant.fiscal_code || t('settings.not_configured')}</p>
     </div>
    </div>
   </SectionCard>

   {/* Printer & Paper Settings */}
   <SectionCard actions={
    <SectionSaveIndicator section="printer" saving={sectionSaving.printer} saved={sectionSaved.printer} errorMsg={sectionError.printer} />
   }>
    <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-1">
     <Printer className="h-4 w-4 text-sky-600" />
     {t('settings.printer_title', 'Printer Settings')}
    </h2>
    <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
     {t('settings.printer_subtitle', 'Select the default paper format for receipts and invoices')}
    </p>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
     {[
      { key: 'A4', label: 'A4', description: t('settings.paper_a4_desc', 'Full-size invoice (default)') },
      { key: 'A5', label: 'A5', description: t('settings.paper_a5_desc', 'Compact format for smaller printers') },
      { key: 'THERMAL_80MM', label: 'Thermal 80mm', description: t('settings.paper_thermal_desc', 'Receipt-style for thermal printers') },
     ].map((option) => {
      const isSelected = tenant.preferred_paper === option.key;
      return (
       <button
        key={option.key}
        onClick={async () => {
         try {
          setSectionState('printer', { saving: true, saved: false, error: '' });
          await apiClient.patch('/tenant', { preferred_paper: option.key });
          setTenant((prev: any) => ({ ...prev, preferred_paper: option.key }));
          setSectionState('printer', { saving: false, saved: true });
         } catch (err: any) {
          setSectionState('printer', { saving: false, error: err.response?.data?.message || t('settings.save_failed', 'Ruajtja dështoi') });
         }
        }}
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
   </>
 )}

 <SectionCard actions={
  <div className="flex items-center gap-3">
   <SectionSaveIndicator section="password" saving={sectionSaving.password} saved={sectionSaved.password} errorMsg={sectionError.password} />
   <SectionSaveIndicator section="mfa" saving={sectionSaving.mfa} saved={sectionSaved.mfa} errorMsg={sectionError.mfa} />
  </div>
 }>
 <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-4">
 <Shield className="h-4 w-4 text-sky-600" />
 {t('settings.security_title')}
 </h2>
 <form onSubmit={handleChangePassword} className="grid gap-3 max-w-md">
 <input type="password" placeholder={t('settings.current_password')} value={passwordForm.oldPassword} onChange={(e) => { setPasswordForm({ ...passwordForm, oldPassword: e.target.value }); setSectionState('password', { saved: false }); }} className="pro-input" required />
 <input type="password" placeholder={t('settings.new_password')} minLength={8} value={passwordForm.newPassword} onChange={(e) => { setPasswordForm({ ...passwordForm, newPassword: e.target.value }); setSectionState('password', { saved: false }); }} className="pro-input" required />
 <div className="flex items-center gap-3">
 <button type="submit" disabled={sectionSaving.password} className="pro-button-primary w-fit inline-flex items-center gap-2">
 {sectionSaving.password ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
 {t('settings.change_password_btn')}
 </button>
 {sectionSaved.password && !sectionSaving.password && (
   <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
     <CheckCircle className="h-3.5 w-3.5" />
     {t('common.saved', 'U ruajt')}
   </span>
 )}
 </div>
 {passwordMsg && <p className="text-xs text-slate-500 dark:text-slate-400">{passwordMsg}</p>}
 </form>

 <div className="mt-6 border-t border-slate-100 pt-4 ">
 <p className="text-sm font-medium text-slate-900 dark:text-white mb-2">{t('settings.mfa_title')}</p>
 <div className="flex flex-wrap gap-2">
 <button onClick={handleMfaSetup} disabled={sectionSaving.mfa} className="pro-button-secondary inline-flex items-center gap-2">
 {sectionSaving.mfa ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
 {t('settings.mfa_setup_btn')}
 </button>
 <button onClick={handleMfaDisable} disabled={sectionSaving.mfa} className="pro-button-secondary inline-flex items-center gap-2">
 {sectionSaving.mfa ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
 {t('settings.mfa_disable_btn')}
 </button>
 {sectionSaved.mfa && !sectionSaving.mfa && (
   <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 self-center">
     <CheckCircle className="h-3.5 w-3.5" />
     {t('common.saved', 'U ruajt')}
   </span>
 )}
 </div>
 {mfaSetup?.secret && (
 <div className="mt-3 space-y-4">
 <div className="space-y-2">
   <p className="text-sm text-slate-500 dark:text-slate-400">Scan this QR code with your authenticator app:</p>
   {mfaSetup.otpauthUrl && (
     <img 
       src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(mfaSetup.otpauthUrl)}`}
       alt="MFA QR Code"
       className="rounded-lg border border-slate-200 dark:border-slate-700"
     />
   )}
   <div>
     <p className="text-xs text-slate-400 mb-1">Or enter this key manually:</p>
     <div className="flex items-center gap-2">
       <code className="flex-1 bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded text-sm font-mono select-all">
         {mfaSetup.secret}
       </code>
       <button onClick={() => navigator.clipboard.writeText(mfaSetup.secret || '')} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
         Copy
       </button>
     </div>
   </div>
 </div>
 <div className="space-y-1.5">
   <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">Verification Code</label>
   <input value={mfaCode} onChange={(e) => { setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setSectionState('mfa', { saved: false }); }} placeholder={t('settings.mfa_code_placeholder')} className="pro-input" />
   <button onClick={handleMfaEnable} disabled={sectionSaving.mfa} className="pro-button-primary bg-emerald-600 hover:bg-emerald-500 inline-flex items-center gap-2">
 {sectionSaving.mfa ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
 {t('settings.mfa_enable_btn')}
   </button>
 </div>
 </div>
 )}
 {mfaMsg && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{mfaMsg}</p>}
 {user && <p className="mt-2 text-xs text-slate-400">{t('settings.signed_in_as', { email: user.email, role: user.role })}</p>}
 </div>
 </SectionCard>

 {Object.keys(integrations).length > 0 && (
 <SectionCard className="p-0">
 <div className="border-b border-slate-100 px-5 py-4 ">
 <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white ">
 <PlugZap className="h-4 w-4 text-sky-600" />
 {t('settings.integration_title')}
 </h2>
 </div>
 <div className="divide-y divide-slate-100">
 {Object.entries(integrations).map(([name, status]) => (
 <div key={name} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
 <div>
 <p className="font-semibold capitalize text-slate-900 dark:text-white ">{name}</p>
 <p className="text-xs text-slate-500 dark:text-slate-400">{t('settings.integration_provider') + ': ' + status.provider}</p>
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
