'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Download, ChevronDown, ChevronUp, Clock, Calendar, User,
  FileText, Filter, Search, FileDown
} from 'lucide-react';
import SoapSignControls from './soap-sign-controls';
import SoapTemplateSummary from './soap-template-summary';

interface PatientTimelineProps {
  soapHistory: any[];
  loading: boolean;
  expandedSoap: string | null;
  setExpandedSoap: (id: string | null) => void;
  /** Optional refetch hook invoked after a note is signed or amended. */
  onNoteChanged?: () => void;
}

const formatDate = (d: string | undefined, locale: string) => {
  if (!d) return '-';
  return new Date(d).toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
};

const VISIT_TYPE_STYLES: Record<string, string> = {
  'Vizitë e parë': 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  'Kontrollë': 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  'Urgjencë': 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
};

function getVisitBadge(note: any, t: (key: string, options?: any) => string) {
  const type = note.visit_type || '';
  const style = VISIT_TYPE_STYLES[type] || 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
  const label = type === 'Vizitë e parë'
    ? t('patient_file.visit_first')
    : type === 'Kontrollë'
      ? t('patient_file.visit_followup')
      : type === 'Urgjencë'
        ? t('patient_file.visit_urgent')
        : type || t('patient_file.visit_other');
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${style}`}>
      {label}
    </span>
  );
}

export default function PatientTimeline({ soapHistory, loading, expandedSoap, setExpandedSoap, onNoteChanged }: PatientTimelineProps) {
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [visitFilter, setVisitFilter] = useState<string>('all');
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('sq') ? 'sq-AL' : 'en-US';

  // Filter logic
  const filtered = soapHistory.filter((note) => {
    const noteDate = note.created_at ? new Date(note.created_at) : null;

    if (dateFrom && noteDate) {
      const from = new Date(dateFrom);
      from.setHours(0, 0, 0, 0);
      if (noteDate < from) return false;
    }

    if (dateTo && noteDate) {
      const to = new Date(dateTo);
      to.setHours(23, 59, 59, 999);
      if (noteDate > to) return false;
    }

    if (visitFilter !== 'all' && note.visit_type !== visitFilter) return false;

    return true;
  });

  const totalCount = soapHistory.length;
  const filteredCount = filtered.length;

  const clearFilters = () => {
    setDateFrom('');
    setDateTo('');
    setVisitFilter('all');
  };

  const hasActiveFilters = !!dateFrom || !!dateTo || visitFilter !== 'all';

  return (
    <div className="p-6">
      {/* Header with summary stats */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Clock className="w-5 h-5 text-sky-500" />
           {t('patient_file.patient_timeline')}
        </h2>
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-700 dark:text-slate-200">{totalCount}</span>
           <span>{t('patient_file.total_visits')}</span>
          {hasActiveFilters && filteredCount !== totalCount && (
            <span className="text-xs text-slate-400">
               ({t('patient_file.filtered_count', { count: filteredCount })})
            </span>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 mb-5 border border-slate-200/60 dark:border-slate-700">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1">
               <Filter className="w-3 h-3" /> {t('patient_file.from_date')}
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1">
               <Filter className="w-3 h-3" /> {t('patient_file.to_date')}
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1">
               <Search className="w-3 h-3" /> {t('patient_file.visit_type')}
            </label>
            <select
              value={visitFilter}
              onChange={(e) => setVisitFilter(e.target.value)}
              className="text-sm rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-400"
            >
               <option value="all">{t('patient_file.all_visits')}</option>
               <option value="Vizitë e parë">{t('patient_file.visit_first')}</option>
               <option value="Kontrollë">{t('patient_file.visit_followup')}</option>
               <option value="Urgjencë">{t('patient_file.visit_urgent')}</option>
            </select>
          </div>
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="text-xs text-sky-600 dark:text-sky-400 hover:underline font-medium pb-1.5"
            >
               {t('patient_file.clear_filters')}
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Clock className="w-6 h-6 animate-spin text-sky-500" />
        </div>
      ) : totalCount === 0 ? (
        /* Empty state — no SOAP notes at all */
        <div className="text-center py-12">
          <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-4">
            <FileText className="w-8 h-8 text-slate-400" />
          </div>
          <p className="text-slate-600 dark:text-slate-300 font-medium mb-1">
             {t('patient_file.no_soap_notes')}
          </p>
          <p className="text-sm text-slate-400 dark:text-slate-500">
             {t('patient_file.timeline_empty_desc')}
          </p>
        </div>
      ) : filtered.length === 0 ? (
        /* Empty state — filters returned nothing */
        <div className="text-center py-12">
          <div className="w-16 h-16 rounded-full bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center mx-auto mb-4">
            <Search className="w-8 h-8 text-amber-400" />
          </div>
          <p className="text-slate-600 dark:text-slate-300 font-medium mb-1">
             {t('patient_file.no_visit_matches')}
          </p>
          <p className="text-sm text-slate-400 dark:text-slate-500 mb-3">
             {t('patient_file.no_visit_matches_desc')}
          </p>
          <button
            onClick={clearFilters}
            className="text-sm text-sky-600 dark:text-sky-400 hover:underline font-medium"
          >
             {t('patient_file.clear_filters')}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((note: any) => {
            const isExpanded = expandedSoap === note.id;
            return (
              <div
                key={note.id}
                id={`soap-${note.id}`}
                className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden scroll-mt-4"
              >
                {/* Collapsed header — clickable for quick navigation */}
                <button
                  onClick={() => setExpandedSoap(isExpanded ? null : note.id)}
                  className="w-full flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors text-left"
                >
                  <div className="flex items-center gap-3 text-sm min-w-0">
                    <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap flex-shrink-0">
                       {formatDate(note.created_at, locale)}
                    </span>
                     {getVisitBadge(note, t)}
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                        note.status === 'SIGNED'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
                      }`}
                    >
                      {note.status === 'SIGNED' ? t('soap.status_signed') : t('soap.status_draft')}
                    </span>
                    <span className="font-medium text-slate-900 dark:text-white truncate">
                       {note.subjective?.substring(0, 80) || t('soap.editor')}
                      {note.subjective?.length > 80 ? '…' : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {note.doctor_name && (
                      <span className="text-xs text-slate-400 dark:text-slate-500 hidden sm:inline">
                        Dr. {note.doctor_name}
                      </span>
                    )}
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </button>

                {/* Expanded content — full SOAP note */}
                {isExpanded && (
                  <div className="px-4 pb-5 pt-3 space-y-4 border-t border-slate-100 dark:border-slate-800">
                    {/* Meta info */}
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                         {formatDate(note.created_at, locale)}
                      </span>
                      {note.doctor_name && (
                        <span className="flex items-center gap-1">
                          <User className="w-3.5 h-3.5" />
                          Dr. {note.doctor_name}
                        </span>
                      )}
                       {getVisitBadge(note, t)}
                    </div>

                    {/* SOAP Sections with colored backgrounds */}
                    <div className="space-y-3">
                      {note.subjective && (
                        <div className="bg-sky-50/50 dark:bg-sky-900/10 rounded-lg p-3">
                          <span className="text-xs font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wide">
                             {t('soap.subjective')}
                          </span>
                          <p className="text-sm text-slate-700 dark:text-slate-300 mt-1 whitespace-pre-wrap">
                            {note.subjective}
                          </p>
                        </div>
                      )}
                      {note.objective && (
                        <div className="bg-teal-50/50 dark:bg-teal-900/10 rounded-lg p-3">
                          <span className="text-xs font-bold text-teal-600 dark:text-teal-400 uppercase tracking-wide">
                             {t('soap.objective')}
                          </span>
                          <p className="text-sm text-slate-700 dark:text-slate-300 mt-1 whitespace-pre-wrap">
                            {note.objective}
                          </p>
                        </div>
                      )}
                      {note.assessment && (
                        <div className="bg-violet-50/50 dark:bg-violet-900/10 rounded-lg p-3">
                          <span className="text-xs font-bold text-violet-600 dark:text-violet-400 uppercase tracking-wide">
                             {t('soap.assessment')}
                          </span>
                          <p className="text-sm text-slate-700 dark:text-slate-300 mt-1 whitespace-pre-wrap">
                            {note.assessment}
                          </p>
                        </div>
                      )}
                      {note.plan && (
                        <div className="bg-amber-50/50 dark:bg-amber-900/10 rounded-lg p-3">
                          <span className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wide">
                             {t('soap.plan')}
                          </span>
                          <p className="text-sm text-slate-700 dark:text-slate-300 mt-1 whitespace-pre-wrap">
                            {note.plan}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Clinical template linkage (read-only) */}
                    {(note.template_id || note.template_data) && (
                      <SoapTemplateSummary
                        templateId={note.template_id}
                        templateVersion={note.template_version}
                        templateData={note.template_data}
                      />
                    )}

                    {/* Actions */}
                    <div className="flex items-center gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <a
                        href={`/api/v1/emr/soap/${note.id}/pdf`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                         {t('patient_file.download_pdf')}
                      </a>
                      <button
                        onClick={() => {
                          const url = new URL(window.location.href);
                          url.hash = `soap-${note.id}`;
                          navigator.clipboard?.writeText(url.toString());
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        <Search className="w-3.5 h-3.5" />
                         {t('patient_file.copy_link')}
                      </button>
                      <SoapSignControls note={note} onChanged={onNoteChanged} />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
