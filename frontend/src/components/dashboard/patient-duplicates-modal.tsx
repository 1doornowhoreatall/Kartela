'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { useSessionStore } from '@/store/use-session-store';
import { formatDate, formatDateTime } from '@/lib/date-format';
import Modal from '@/components/ui/modal';
import { AlertTriangle, CheckCircle2, ChevronLeft, Copy, Loader2, RefreshCw, Users } from 'lucide-react';
import type { DuplicateGroup, DuplicateReport, MergePatientsResult } from '@/types';

/**
 * Patient duplicates & merge workflow (completes cycle-8 duplicate detection + cycle-10 merge).
 *
 * - GET  /patients/duplicates -> read-only report of likely-duplicate patient groups.
 *   Visible to the roles the backend allows: CLINIC_OWNER, DOCTOR, NURSE, RECEPTIONIST.
 * - POST /patients/merge      -> merges a duplicate (source) record into the survivor (target).
 *   CLINIC_OWNER only; other roles never see the merge action.
 *
 * The component is a single modal with three views: list -> merge form -> result summary,
 * so no dialogs are ever stacked on top of each other.
 */

/** Backend repoint relation key -> i18n key for its user-facing label. */
const RELATION_LABEL_KEYS: Record<string, string> = {
  allergies: 'patients.duplicates.relation.allergies',
  appointment: 'patients.duplicates.relation.appointment',
  vitalSign: 'patients.duplicates.relation.vitalSign',
  sOAPNote: 'patients.duplicates.relation.sOAPNote',
  prescription: 'patients.duplicates.relation.prescription',
  medicationAdministration: 'patients.duplicates.relation.medicationAdministration',
  labOrder: 'patients.duplicates.relation.labOrder',
  imagingOrder: 'patients.duplicates.relation.imagingOrder',
  invoice: 'patients.duplicates.relation.invoice',
  document: 'patients.duplicates.relation.document',
  recurringAppointment: 'patients.duplicates.relation.recurringAppointment',
  patientIntakeForm: 'patients.duplicates.relation.patientIntakeForm',
  recallLog: 'patients.duplicates.relation.recallLog',
  consentSignature: 'patients.duplicates.relation.consentSignature',
  user: 'patients.duplicates.relation.user',
};

/** Duplicate criterion -> i18n key for its badge label. */
const CRITERION_LABEL_KEYS: Record<string, string> = {
  national_id: 'patients.duplicates.criterion.national_id',
  phone: 'patients.duplicates.criterion.phone',
  name_and_dob: 'patients.duplicates.criterion.name_and_dob',
};

/** MergePatientsResult.medical_info_action -> i18n key. */
const MEDICAL_INFO_ACTION_KEYS: Record<string, string> = {
  repointed: 'patients.duplicates.medical_info_action.repointed',
  merged_into_target: 'patients.duplicates.medical_info_action.merged_into_target',
  none: 'patients.duplicates.medical_info_action.none',
};

/** MergePatientsResult.national_id_action -> i18n key. */
const NATIONAL_ID_ACTION_KEYS: Record<string, string> = {
  kept: 'patients.duplicates.national_id_action.kept',
  moved_to_target: 'patients.duplicates.national_id_action.moved_to_target',
  cleared: 'patients.duplicates.national_id_action.cleared',
  not_applicable: 'patients.duplicates.national_id_action.not_applicable',
};

interface PatientDuplicatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Called after a successful merge so the patients list can refresh. */
  onMerged?: () => void;
}

type ModalView = 'list' | 'merge' | 'result';

export default function PatientDuplicatesModal({ isOpen, onClose, onMerged }: PatientDuplicatesModalProps) {
  const { t } = useTranslation();
  const { user } = useSessionStore();
  // Merge is permission-gated (patients.merge: owner/super-admin).
  const canMerge = Boolean(user?.permissions?.includes('patients.merge'));

  const [report, setReport] = useState<DuplicateReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [view, setView] = useState<ModalView>('list');
  const [mergeGroup, setMergeGroup] = useState<DuplicateGroup | null>(null);
  const [targetId, setTargetId] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [reason, setReason] = useState('');
  const [merging, setMerging] = useState(false);
  const [mergeError, setMergeError] = useState('');
  const [result, setResult] = useState<MergePatientsResult | null>(null);

  const fetchDuplicates = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError('');
      const res = await apiClient.get('/patients/duplicates');
      const raw = res.data?.data ?? res.data;
      setReport(raw as DuplicateReport);
    } catch {
      setReport(null);
      setLoadError(t('patients.duplicates.load_error'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (isOpen) {
      setView('list');
      setMergeGroup(null);
      setResult(null);
      setMergeError('');
      fetchDuplicates();
    }
  }, [isOpen, fetchDuplicates]);

  /** Open the merge form for a group, pre-selecting the suggested primary as survivor. */
  const openMerge = (group: DuplicateGroup) => {
    if (group.patients.length < 2) return;
    const suggested = group.patients.find((p) => p.id === group.suggested_primary_id);
    const target = (suggested ?? group.patients[0]).id;
    const source = group.patients.find((p) => p.id !== target)?.id ?? '';
    setMergeGroup(group);
    setTargetId(target);
    setSourceId(source);
    setReason('');
    setMergeError('');
    setResult(null);
    setView('merge');
  };

  /** When the survivor changes, make sure the source is not the same record. */
  const handleTargetChange = (id: string) => {
    setTargetId(id);
    if (id === sourceId && mergeGroup) {
      setSourceId(mergeGroup.patients.find((p) => p.id !== id)?.id ?? '');
    }
  };

  /** Map merge failures to user-friendly messages (409 already-merged, 403 non-owner, ...). */
  const mergeErrorMessage = (err: unknown): string => {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 409) return t('patients.duplicates.error_conflict');
    if (status === 403) return t('patients.duplicates.error_forbidden');
    if (status === 404) return t('patients.duplicates.error_not_found');
    const message = (err as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
    if (typeof message === 'string' && message) return message;
    if (Array.isArray(message)) return message.join(', ');
    return t('patients.duplicates.error_generic');
  };

  const handleSubmitMerge = async () => {
    if (!mergeGroup) return;
    if (!targetId || !sourceId || targetId === sourceId) {
      setMergeError(t('patients.duplicates.merge_required'));
      return;
    }
    try {
      setMerging(true);
      setMergeError('');
      const trimmedReason = reason.trim();
      const res = await apiClient.post('/patients/merge', {
        source_patient_id: sourceId,
        target_patient_id: targetId,
        ...(trimmedReason ? { reason: trimmedReason } : {}),
      });
      const raw = res.data?.data ?? res.data;
      setResult(raw as MergePatientsResult);
      setView('result');
      // Refresh the patients list and the duplicates report (group disappears).
      onMerged?.();
      void fetchDuplicates();
    } catch (err) {
      setMergeError(mergeErrorMessage(err));
    } finally {
      setMerging(false);
    }
  };

  const backToList = () => {
    setMergeError('');
    setResult(null);
    setMergeGroup(null);
    setView('list');
  };

  const criterionLabel = (criterion: string) => {
    const key = CRITERION_LABEL_KEYS[criterion];
    return key ? t(key) : criterion;
  };

  const relationLabel = (relation: string) => {
    const key = RELATION_LABEL_KEYS[relation];
    return key ? t(key) : relation;
  };

  const renderPatientRow = (patient: DuplicateGroup['patients'][number], highlighted: boolean) => (
    <li
      key={patient.id}
      className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-3 py-2 text-sm ${
        highlighted
          ? 'border-emerald-300 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/20'
          : 'border-slate-200 dark:border-slate-700'
      }`}
    >
      <span className="font-semibold text-slate-800 dark:text-slate-200">{patient.full_name}</span>
      {highlighted && (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
          {t('patients.duplicates.suggested_primary')}
        </span>
      )}
      <span className="text-xs text-slate-500 dark:text-slate-400">
        {t('patients.duplicates.dob')}: {formatDate(patient.date_of_birth)}
      </span>
      {patient.national_id && (
        <span className="text-xs font-mono text-slate-400">{patient.national_id}</span>
      )}
      {patient.phone && (
        <span className="text-xs font-mono text-slate-400">{patient.phone}</span>
      )}
      <span className="text-[10px] text-slate-400">
        {formatDate(patient.created_at)}
      </span>
    </li>
  );

  const renderMergeOptions = () => {
    if (!mergeGroup) return null;
    return (
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <p>{t('patients.duplicates.merge_warning')}</p>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t('patients.duplicates.merge_target_label')}
          </p>
          {mergeGroup.patients.map((patient) => (
            <label
              key={patient.id}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                targetId === patient.id
                  ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/30'
                  : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
              }`}
            >
              <input
                type="radio"
                name="merge-target"
                className="mt-1"
                checked={targetId === patient.id}
                onChange={() => handleTargetChange(patient.id)}
              />
              <span className="text-sm">
                <span className="font-semibold text-slate-800 dark:text-slate-200">{patient.full_name}</span>
                <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                  {formatDate(patient.date_of_birth)}
                  {patient.national_id ? ` \u00b7 ${patient.national_id}` : ''}
                  {patient.id === mergeGroup.suggested_primary_id
                    ? ` \u00b7 ${t('patients.duplicates.suggested_primary')}`
                    : ''}
                </span>
              </span>
            </label>
          ))}
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t('patients.duplicates.merge_source_label')}
          </p>
          {mergeGroup.patients
            .filter((patient) => patient.id !== targetId)
            .map((patient) => (
              <label
                key={patient.id}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                  sourceId === patient.id
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/30'
                    : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                }`}
              >
                <input
                  type="radio"
                  name="merge-source"
                  className="mt-1"
                  checked={sourceId === patient.id}
                  onChange={() => setSourceId(patient.id)}
                />
                <span className="text-sm">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{patient.full_name}</span>
                  <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                    {formatDate(patient.date_of_birth)}
                  </span>
                </span>
              </label>
            ))}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t('patients.duplicates.merge_reason_label')}
          </label>
          <textarea
            rows={2}
            maxLength={1000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t('patients.duplicates.merge_reason_placeholder')}
            className="w-full rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none"
          />
        </div>

        {mergeError && (
          <div className="bg-red-50 border border-red-500 text-red-600 p-4 rounded-xl text-sm font-medium">
            {mergeError}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={backToList}
            disabled={merging}
            className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={handleSubmitMerge}
            disabled={merging || !targetId || !sourceId || targetId === sourceId}
            className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 hover:from-sky-600 hover:to-teal-600 text-white text-sm font-semibold disabled:opacity-50 transition-all shadow-md"
          >
            {merging && <Loader2 className="w-4 h-4 animate-spin" />}
            {t('patients.duplicates.merge_confirm')}
          </button>
        </div>
      </div>
    );
  };

  const renderResult = () => {
    if (!result) return null;
    const survivor = mergeGroup?.patients.find((p) => p.id === result.target_id);
    const mergedIn = mergeGroup?.patients.find((p) => p.id === result.source_id);
    const repointedEntries = Object.entries(result.repointed).filter(([, count]) => count > 0);
    const repointedTotal = Object.values(result.repointed).reduce((sum, count) => sum + count, 0);
    const medicalInfoKey = MEDICAL_INFO_ACTION_KEYS[result.medical_info_action];
    const nationalIdKey = NATIONAL_ID_ACTION_KEYS[result.national_id_action];
    return (
      <div className="space-y-5">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-8 w-8 flex-shrink-0 text-emerald-500" />
          <div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {t('patients.duplicates.merge_success_title')}
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {t('patients.duplicates.merge_success_desc')}
            </p>
          </div>
        </div>

        <div className="space-y-1 rounded-xl border border-slate-200 dark:border-slate-700 p-4 text-sm">
          <p>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {t('patients.duplicates.survivor_label')}: 
            </span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {survivor?.full_name ?? result.target_id}
            </span>
          </p>
          <p>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {t('patients.duplicates.merged_in_label')}: 
            </span>
            <span className="font-semibold text-slate-800 dark:text-slate-200 line-through">
              {mergedIn?.full_name ?? result.source_id}
            </span>
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t('patients.duplicates.repointed_total', { count: repointedTotal })}
          </p>
          {repointedEntries.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {repointedEntries.map(([relation, count]) => (
                <li
                  key={relation}
                  className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-700 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800"
                >
                  {relationLabel(relation)}
                  <span className="font-bold">{count}</span>
                </li>
              ))}
            </ul>
          )}
          {result.allergies_removed > 0 && (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {t('patients.duplicates.allergies_removed', { count: result.allergies_removed })}
            </p>
          )}
          {medicalInfoKey && (
            <p className="text-sm text-slate-600 dark:text-slate-400">{t(medicalInfoKey)}</p>
          )}
          {result.national_id_action !== 'not_applicable' && nationalIdKey && (
            <p className="text-sm text-slate-600 dark:text-slate-400">{t(nationalIdKey)}</p>
          )}
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={backToList}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 hover:from-sky-600 hover:to-teal-600 text-white text-sm font-semibold transition-all shadow-md"
          >
            {t('patients.duplicates.done')}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* View 1: read-only duplicate groups */}
      <Modal
        isOpen={isOpen && view === 'list'}
        onClose={onClose}
        title={t('patients.duplicates.title')}
        maxWidth="max-w-3xl"
      >
        <div className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {t('patients.duplicates.subtitle')}
              </p>
              {report && (
                <p className="mt-1 text-xs text-slate-400">
                  {t('patients.duplicates.groups_found', { count: report.total_groups })}
                  {' \u00b7 '}
                  {t('patients.duplicates.generated_at', { time: formatDateTime(report.generated_at) })}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => void fetchDuplicates()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              {t('common.refresh')}
            </button>
          </div>

          {loading && (
            <div className="flex h-48 items-center justify-center">
              <Loader2 className="w-8 h-8 text-sky-600 animate-spin" />
            </div>
          )}

          {!loading && loadError && (
            <div className="bg-red-50 border border-red-500 text-red-600 p-4 rounded-xl text-sm font-medium">
              {loadError}
            </div>
          )}

          {!loading && !loadError && report && report.groups.length === 0 && (
            <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700 p-10 text-center">
              <Users className="mx-auto mb-3 h-10 w-10 text-slate-300" />
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                {t('patients.duplicates.empty')}
              </p>
            </div>
          )}

          {!loading && !loadError && report && report.groups.length > 0 && (
            <div className="space-y-4">
              {report.groups.map((group) => (
                <div
                  key={`${group.criterion}:${group.match_key}`}
                  className="rounded-2xl border border-slate-200/60 dark:border-slate-700 p-4 shadow-sm space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
                        <Copy className="w-2.5 h-2.5" />
                        {criterionLabel(group.criterion)}
                      </span>
                      <p className="mt-1.5 truncate text-xs font-mono text-slate-500 dark:text-slate-400" title={group.match_key}>
                        {group.match_key}
                      </p>
                    </div>
                    {canMerge && (
                      <button
                        type="button"
                        onClick={() => openMerge(group)}
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-teal-500 hover:from-sky-600 hover:to-teal-600 px-4 py-2 text-xs font-semibold text-white transition-all shadow-md flex-shrink-0"
                      >
                        {t('patients.duplicates.merge_action')}
                      </button>
                    )}
                  </div>
                  <ul className="space-y-2">
                    {group.patients.map((patient) =>
                      renderPatientRow(patient, patient.id === group.suggested_primary_id)
                    )}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* View 2: merge form (CLINIC_OWNER only) */}
      <Modal
        isOpen={isOpen && view === 'merge' && canMerge}
        onClose={backToList}
        title={t('patients.duplicates.merge_title')}
        maxWidth="max-w-2xl"
      >
        <div className="p-6">
          <button
            type="button"
            onClick={backToList}
            disabled={merging}
            className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-sky-600 hover:text-sky-700 disabled:opacity-50 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            {t('patients.duplicates.back_to_list')}
          </button>
          {mergeGroup && (
            <p className="mb-4 text-xs font-mono text-slate-400">
              {mergeGroup.match_key}
            </p>
          )}
          {renderMergeOptions()}
        </div>
      </Modal>

      {/* View 3: merge result summary */}
      <Modal
        isOpen={isOpen && view === 'result'}
        onClose={backToList}
        title={t('patients.duplicates.merge_success_title')}
        maxWidth="max-w-lg"
      >
        <div className="p-6">{renderResult()}</div>
      </Modal>
    </>
  );
}
