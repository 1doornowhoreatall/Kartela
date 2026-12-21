'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { useSessionStore } from '@/store/use-session-store';
import Modal from '@/components/ui/modal';
import type { ClinicalTemplate, ClinicalTemplateSection, SelectedTemplate, TemplateData } from '@/lib/clinical-templates';
import { ClipboardList, Loader2, AlertTriangle, X, ChevronLeft } from 'lucide-react';

/**
 * ClinicalTemplatePicker — 'Use template' button (DOCTOR / CLINIC_OWNER only, mirroring
 * the backend role gate) that opens a modal: specialty picker -> template list
 * (name + version) -> fill the template's sections as a form (values bind by section key).
 * On confirm it hands the parent a SelectedTemplate; the parent attaches
 * template_id + template_data to the SOAP note save payload (template_version is
 * omitted so the server snapshots it).
 */
interface ClinicalTemplatePickerProps {
  selected: SelectedTemplate | null;
  onSelect: (sel: SelectedTemplate | null) => void;
}

const inputClass =
  'w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent';

export default function ClinicalTemplatePicker({ selected, onSelect }: ClinicalTemplatePickerProps) {
  const { t } = useTranslation();
  const { user } = useSessionStore();

  // Role gate mirroring the backend @Roles gate for the template + SOAP template linkage.
  const canUseTemplates = user?.role === 'DOCTOR' || user?.role === 'CLINIC_OWNER';

  const [isOpen, setIsOpen] = useState(false);
  const [allTemplates, setAllTemplates] = useState<ClinicalTemplate[]>([]);
  const [specialty, setSpecialty] = useState('');
  const [templates, setTemplates] = useState<ClinicalTemplate[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [active, setActive] = useState<ClinicalTemplate | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');

  const specialties = useMemo(() => {
    const set = new Set<string>();
    for (const tpl of allTemplates) if (tpl.specialty) set.add(tpl.specialty);
    return [...set].sort();
  }, [allTemplates]);

  const fetchTemplates = useCallback(async (spec: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get('/emr/clinical-templates', {
        params: spec ? { specialty: spec } : undefined,
      });
      const list: ClinicalTemplate[] = res.data?.data || res.data || [];
      setTemplates(Array.isArray(list) ? list : []);
      if (!spec) setAllTemplates(Array.isArray(list) ? list : []);
    } catch {
      setError(t('clinical_templates.load_failed'));
      setTemplates([]);
    } finally {
      setLoading(false);
    }
  }, [t]);

  // Fetch on open: full active list (also derives the specialty options).
  useEffect(() => {
    if (isOpen) fetchTemplates('');
  }, [isOpen, fetchTemplates]);

  const handleSpecialtyChange = (spec: string) => {
    setSpecialty(spec);
    setActive(null);
    fetchTemplates(spec);
  };

  const openTemplateForm = (tpl: ClinicalTemplate) => {
    setActive(tpl);
    setFormError('');
    const initial: Record<string, string> = {};
    for (const section of tpl.content || []) {
      initial[section.key] =
        section.defaultValue !== undefined && section.defaultValue !== null
          ? String(section.defaultValue)
          : '';
    }
    setFormValues(initial);
  };

  const updateValue = (key: string, value: string) => {
    setFormValues((prev) => ({ ...prev, [key]: value }));
  };

  const confirm = () => {
    if (!active) return;
    const data: TemplateData = {};
    for (const section of active.content || []) {
      const raw = (formValues[section.key] ?? '').toString();
      if (section.required && raw.trim() === '') {
        setFormError(t('clinical_templates.required_fields_missing'));
        return;
      }
      if (raw.trim() === '') continue;
      data[section.key] = section.type === 'number' ? parseFloat(raw) : raw;
    }
    setFormError('');
    onSelect({ template_id: active.id, name: active.name, version: active.version, data });
    setIsOpen(false);
    setActive(null);
  };

  const removeSelected = () => {
    onSelect(null);
    setActive(null);
  };

  if (!canUseTemplates) return null;

  const renderSectionField = (section: ClinicalTemplateSection) => {
    const value = formValues[section.key] ?? '';
    const label = (
      <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1 block">
        {section.label}
        {section.required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
    );
    switch (section.type) {
      case 'textarea':
        return (
          <div key={section.key}>
            {label}
            <textarea
              rows={3}
              value={value}
              onChange={(e) => updateValue(section.key, e.target.value)}
              className={inputClass}
            />
          </div>
        );
      case 'select':
        return (
          <div key={section.key}>
            {label}
            <select
              value={value}
              onChange={(e) => updateValue(section.key, e.target.value)}
              className={inputClass}
            >
              <option value="">—</option>
              {(section.options || []).map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </div>
        );
      case 'number':
        return (
          <div key={section.key}>
            {label}
            <input
              type="number"
              value={value}
              onChange={(e) => updateValue(section.key, e.target.value)}
              className={inputClass}
            />
          </div>
        );
      case 'date':
        return (
          <div key={section.key}>
            {label}
            <input
              type="date"
              value={value}
              onChange={(e) => updateValue(section.key, e.target.value)}
              className={inputClass}
            />
          </div>
        );
      case 'text':
      default:
        return (
          <div key={section.key}>
            {label}
            <input
              type="text"
              value={value}
              onChange={(e) => updateValue(section.key, e.target.value)}
              className={inputClass}
            />
          </div>
        );
    }
  };

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-900/20 text-sky-700 dark:text-sky-300 text-xs font-semibold hover:bg-sky-100 dark:hover:bg-sky-900/40 transition-colors"
      >
        <ClipboardList className="w-3.5 h-3.5" />
        {t('clinical_templates.use_template')}
      </button>
      {selected && (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 text-xs font-medium max-w-[260px]">
          <span className="truncate">
            {t('clinical_templates.using_template')} {selected.name}{' '}
            {t('clinical_templates.version_badge', { version: selected.version })}
          </span>
          <button
            type="button"
            onClick={removeSelected}
            aria-label={t('clinical_templates.remove_template')}
            title={t('clinical_templates.remove_template')}
            className="hover:text-red-500 flex-shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </span>
      )}

      <Modal
        isOpen={isOpen}
        onClose={() => { setIsOpen(false); setActive(null); setFormError(''); }}
        title={t('clinical_templates.title')}
        maxWidth="max-w-2xl"
      >
        <div className="p-6 space-y-4">
          {/* Specialty picker */}
          <div>
            <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1 block">
              {t('clinical_templates.select_specialty')}
            </label>
            <select
              value={specialty}
              onChange={(e) => handleSpecialtyChange(e.target.value)}
              disabled={loading}
              className={inputClass}
            >
              <option value="">{t('clinical_templates.all_specialties')}</option>
              {specialties.map((spec) => (
                <option key={spec} value={spec}>{spec}</option>
              ))}
            </select>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/10 p-3 text-xs text-red-600 dark:text-red-400">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span className="flex-1">{error}</span>
              <button
                type="button"
                onClick={() => fetchTemplates(specialty)}
                className="font-semibold underline hover:no-underline"
              >
                {t('common.retry')}
              </button>
            </div>
          )}

          {/* Template form vs. template list */}
          {active ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => { setActive(null); setFormError(''); }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                {t('clinical_templates.back_to_list')}
              </button>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {active.name}{' '}
                  <span className="text-xs font-normal text-slate-400">
                    {t('clinical_templates.version_badge', { version: active.version })}
                  </span>
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {t('clinical_templates.template_details')}
                </p>
              </div>
              <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
                {(active.content || []).map(renderSectionField)}
              </div>
              {formError && (
                <p className="text-xs text-red-600 dark:text-red-400">{formError}</p>
              )}
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => { setIsOpen(false); setActive(null); }}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  onClick={confirm}
                  className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-sky-500 hover:bg-sky-600 transition-colors"
                >
                  {t('clinical_templates.use_this')}
                </button>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                {t('clinical_templates.choose_template')}
              </p>
              {loading ? (
                <div className="flex justify-center py-10">
                  <Loader2 className="w-6 h-6 animate-spin text-sky-500" />
                </div>
              ) : templates.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-10">
                  {specialty
                    ? t('clinical_templates.no_templates_specialty')
                    : t('clinical_templates.no_templates')}
                </p>
              ) : (
                <ul className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
                  {templates.map((tpl) => (
                    <li key={tpl.id}>
                      <button
                        type="button"
                        onClick={() => openTemplateForm(tpl)}
                        className="w-full text-left px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-sky-400 dark:hover:border-sky-600 hover:bg-sky-50/50 dark:hover:bg-sky-900/10 transition-colors flex items-center justify-between gap-3"
                      >
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {tpl.name}
                          </span>
                          <span className="block text-xs text-slate-400 mt-0.5">
                            {tpl.specialty} · {(tpl.content || []).length}{' '}
                            {t('clinical_templates.section_count')}
                          </span>
                        </span>
                        <span className="flex-shrink-0 text-xs font-mono font-semibold px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                          {t('clinical_templates.version_badge', { version: tpl.version })}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}