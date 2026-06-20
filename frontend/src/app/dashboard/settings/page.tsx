'use client';

import { useEffect, useState, FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { useSessionStore } from '@/store/use-session-store';
import { AlertCircle, Building2, CheckCircle, Loader2, PlugZap, Shield, XCircle } from 'lucide-react';
import Breadcrumbs from '@/components/ui/breadcrumbs';

export default function SettingsPage() {
 const { t } = useTranslation();
 const { user } = useSessionStore();
 const [tenant, setTenant] = useState<any>(null);
 const [integrations, setIntegrations] = useState<Record<string, any>>({});
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState('');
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

 return (
 <div className="space-y-6">
 <Breadcrumbs items={[{label: 'Settings'}]} />
 <div>
 <h1 className="text-2xl font-bold text-slate-900 dark:text-white ">{t('settings.title')}</h1>
 <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{t('settings.subtitle')}</p>
 </div>

 {error && (
 <div className="flex items-center gap-2 rounded-xl border border-red-500 bg-red-50 p-4 text-sm text-red-600">
 <AlertCircle className="h-4 w-4" />
 {error}
 </div>
 )}

 {tenant && (
 <section className="rounded-2xl border border-slate-200/60 bg-white dark:bg-slate-900 p-5 shadow-sm ">
 <div className="flex items-center gap-3">
 <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-emerald-600">
 <Building2 className="h-5 w-5" />
 </div>
 <div>
 <h2 className="font-bold text-slate-900 dark:text-white ">{tenant.name}</h2>
 <p className="text-xs text-slate-500 dark:text-slate-400">{tenant.email} · NIPT: {tenant.fiscal_code || t('settings.not_configured')}</p>
 </div>
 </div>
 </section>
 )}

 <section className="rounded-2xl border border-slate-200/60 bg-white dark:bg-slate-900 p-5 shadow-sm ">
 <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-4">
 <Shield className="h-4 w-4 text-sky-600" />
 {t('settings.security_title')}
 </h2>
 <form onSubmit={handleChangePassword} className="grid gap-3 max-w-md">
 <input type="password" placeholder={t('settings.current_password')} value={passwordForm.oldPassword} onChange={(e) => setPasswordForm({ ...passwordForm, oldPassword: e.target.value })} className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm " required />
 <input type="password" placeholder={t('settings.new_password')} minLength={8} value={passwordForm.newPassword} onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })} className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm " required />
 <button type="submit" className="w-fit rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white">{t('settings.change_password_btn')}</button>
 {passwordMsg && <p className="text-xs text-slate-500 dark:text-slate-400">{passwordMsg}</p>}
 </form>

 <div className="mt-6 border-t border-slate-100 pt-4 ">
 <p className="text-sm font-medium text-slate-900 dark:text-white mb-2">{t('settings.mfa_title')}</p>
 <div className="flex flex-wrap gap-2">
 <button onClick={handleMfaSetup} className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm ">{t('settings.mfa_setup_btn')}</button>
 <button onClick={handleMfaDisable} className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm ">{t('settings.mfa_disable_btn')}</button>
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
   <input value={mfaCode} onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder={t('settings.mfa_code_placeholder')} className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm " />
   <button onClick={handleMfaEnable} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">{t('settings.mfa_enable_btn')}</button>
 </div>
 </div>
 )}
 {mfaMsg && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{mfaMsg}</p>}
 {user && <p className="mt-2 text-xs text-slate-400">{t('settings.signed_in_as', { email: user.email, role: user.role })}</p>}
 </div>
 </section>

 {Object.keys(integrations).length > 0 && (
 <section className="rounded-2xl border border-slate-200/60 bg-white dark:bg-slate-900 shadow-sm ">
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
 <span className={`inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${status.ready ? 'bg-emerald-500 text-emerald-600' : 'bg-amber-500 text-amber-600'}`}>
 {status.ready ? <CheckCircle className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
 {status.ready ? t('settings.integration_ready') : t('settings.integration_needs_creds')}
 </span>
 </div>
 ))}
 </div>
 </section>
 )}
 </div>
 );
}
