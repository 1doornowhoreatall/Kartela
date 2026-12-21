'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import type { ClinicalTemplate, TemplateData } from '@/lib/clinical-templates';
import { ClipboardList } from 'lucide-react';

/**
 * SoapTemplateSummary — read-only display of the clinical template linked to a SOAP
 * note: a 'Template: <name> v<version>' label plus the recorded answers.
 *
 * The note read endpoints return template_id / template_version / template_data
 * (nullable). The template definition (name + section labels) is fetched by id so
 * recorded values can be shown with human labels; if the fetch fails (e.g. the
 * viewer lacks template read access, or the template was removed) the section keys
 * are shown as labels instead. Renders nothing when no template is linked.
 */
interface SoapTemplateSummaryProps {
  templateId?: string | null;
  templateVersion?: number | null;
  templateData?: TemplateData | null;
}

export default function SoapTemplateSummary({ templateId, templateVersion, templateData }: SoapTemplateSummaryProps) {
  const { t } = useTranslation();
  const [definition, setDefinition] = useState<ClinicalTemplate | null>(null);

  const hasTemplate = Boolean(templateId) || Boolean(templateData && Object.keys(templateData).length > 0);

  useEffect(() => {
    let cancelled = false;
    if (!templateId) {
      setDefinition(null);
      return;
    }
    apiClient.get(`/emr/clinical-templates/${templateId}`)
      .then((res) => {
        if (!cancelled) setDefinition((res.data?.data || res.data) as ClinicalTemplate);
      })
      .catch(() => {
        if (!cancelled) setDefinition(null);
      });
    return () => { cancelled = true; };
  }, [templateId]);

  if (!hasTemplate) return null;

  const entries = Object.entries(templateData || {});
  const labelFor = (key: string) => {
    const section = (definition?.content || []).find((s) => s.key === key);
    return section?.label || key;
  };

  const heading = definition?.name
    ? t('clinical_templates.template_label', { name: definition.name, version: templateVersion ?? definition.version })
    : templateVersion != null
      ? t('clinical_templates.template_label_no_name', { version: templateVersion })
      : t('clinical_templates.template_label_bare');

  return (
    <div className="rounded-lg border border-sky-100 dark:border-sky-900/40 bg-sky-50/50 dark:bg-sky-900/10 p-3">
      <div className="flex items-center gap-1.5 text-xs font-bold text-sky-700 dark:text-sky-300 uppercase tracking-wide">
        <ClipboardList className="w-3.5 h-3.5" />
        {heading}
      </div>
      {entries.length === 0 ? (
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          {t('clinical_templates.no_answers')}
        </p>
      ) : (
        <dl className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
          {entries.map(([key, value]) => (
            <div key={key} className="flex items-baseline gap-2 text-xs min-w-0">
              <dt className="font-semibold text-slate-500 dark:text-slate-400 flex-shrink-0 max-w-[45%] truncate">
                {labelFor(key)}
              </dt>
              <dd className="text-slate-700 dark:text-slate-300 break-words min-w-0">
                {String(value)}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}