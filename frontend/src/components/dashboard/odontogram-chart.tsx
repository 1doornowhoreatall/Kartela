'use client';

/**
 * Odontogram (tooth chart) — FDI 52-tooth visualization for the patient record.
 *
 * Backend contract (backend/src/modules/emr/odontogram.*):
 *   GET /emr/odontogram/:patientId        -> { patient_id, teeth: OdontogramTooth[] } (all 52 FDI teeth)
 *   PUT /emr/odontogram/:patientId/:tooth -> upsert { condition, procedure?, notes? }
 *
 * Constants mirror backend/src/modules/emr/odontogram.constants.ts.
 * Layout convention: the patient faces the examiner, so the patient's right
 * side (FDI quadrant 1) is drawn on the left of the screen. Upper row:
 * 18..11 | 21..28, lower row: 48..41 | 31..38; the primary dentition
 * (51-55, 61-65, 71-75, 81-85) is mirrored the same way. Unrecorded teeth
 * render neutral (never green): absence of a record is not evidence of health.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import apiClient from '@/lib/api-client';
import { useSessionStore } from '@/store/use-session-store';
import Modal from '@/components/ui/modal';
import { toast } from '@/store/use-toast-store';
import { Loader2, AlertTriangle, RefreshCw, Smile, X, Anchor } from 'lucide-react';

// ─── Constants (mirror of backend odontogram.constants.ts — keep in sync) ───

const ODONTOGRAM_CONDITIONS = [
  'HEALTHY',
  'CARIES',
  'FILLED',
  'ROOT_CANAL',
  'CROWN',
  'MISSING',
  'EXTRACTED',
  'IMPLANT',
] as const;

const ODONTOGRAM_PROCEDURES = ['FILLING', 'EXTRACTION', 'ROOT_CANAL', 'CROWN', 'IMPLANT'] as const;

/** All 52 valid FDI tooth numbers in chart order (same construction as the backend). */
const ALL_FDI_TEETH: string[] = (() => {
  const teeth: string[] = [];
  for (let quadrant = 1; quadrant <= 8; quadrant++) {
    const maxPosition = quadrant <= 4 ? 8 : 5;
    for (let position = 1; position <= maxPosition; position++) {
      teeth.push(String(quadrant) + String(position));
    }
  }
  return teeth;
})();

/** Display rows, left-to-right as seen by the examiner (patient faces the viewer). */
const UPPER_PERMANENT_ROW = ['18', '17', '16', '15', '14', '13', '12', '11', '21', '22', '23', '24', '25', '26', '27', '28'];
const UPPER_PRIMARY_ROW = ['55', '54', '53', '52', '51', '61', '62', '63', '64', '65'];
const LOWER_PERMANENT_ROW = ['48', '47', '46', '45', '44', '43', '42', '41', '31', '32', '33', '34', '35', '36', '37', '38'];
const LOWER_PRIMARY_ROW = ['85', '84', '83', '82', '81', '71', '72', '73', '74', '75'];

/** Static i18n keys per condition/procedure (literals so the i18n audit can resolve them). */
const CONDITION_LABEL_KEYS: Record<string, string> = {
  HEALTHY: 'odontogram.conditions.HEALTHY',
  CARIES: 'odontogram.conditions.CARIES',
  FILLED: 'odontogram.conditions.FILLED',
  ROOT_CANAL: 'odontogram.conditions.ROOT_CANAL',
  CROWN: 'odontogram.conditions.CROWN',
  MISSING: 'odontogram.conditions.MISSING',
  EXTRACTED: 'odontogram.conditions.EXTRACTED',
  IMPLANT: 'odontogram.conditions.IMPLANT',
};

const PROCEDURE_LABEL_KEYS: Record<string, string> = {
  FILLING: 'odontogram.procedures.FILLING',
  EXTRACTION: 'odontogram.procedures.EXTRACTION',
  ROOT_CANAL: 'odontogram.procedures.ROOT_CANAL',
  CROWN: 'odontogram.procedures.CROWN',
  IMPLANT: 'odontogram.procedures.IMPLANT',
};

/** One distinct Tailwind class set per condition (full literals for Tailwind's scanner). */
const CONDITION_STYLES: Record<string, string> = {
  HEALTHY: 'bg-emerald-500 border-emerald-600 text-white',
  CARIES: 'bg-red-500 border-red-600 text-white',
  FILLED: 'bg-slate-500 border-slate-600 text-white',
  ROOT_CANAL: 'bg-violet-500 border-violet-600 text-white',
  CROWN: 'bg-amber-400 border-amber-500 text-amber-950',
  MISSING: 'bg-slate-200 border-slate-300 border-dashed text-slate-500',
  EXTRACTED: 'bg-orange-100 border-orange-400 text-orange-700',
  IMPLANT: 'bg-sky-500 border-sky-600 text-white',
};

/** Neutral style for teeth with no record — deliberately NOT green/healthy. */
const UNRECORDED_STYLE = 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 border-dashed text-slate-400 dark:text-slate-500';

interface OdontogramTooth {
  tooth_number: string;
  recorded: boolean;
  condition: string | null;
  procedure: string | null;
  notes: string | null;
  recorded_by: string | null;
  recorded_at: string | null;
}

/** Gentle parabolic offset (px) so each arch reads as a curve, midline lowest/highest. */
function archOffset(index: number, total: number, curve: number): number {
  const d = Math.abs(index - (total - 1) / 2) + 0.5;
  return Math.round(d * d * curve);
}

function formatRecordedDate(value: string, lang: string): string {
  return new Date(value).toLocaleDateString(lang === 'sq' ? 'sq-AL' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

// ─── Single tooth cell ──────────────────────────────────────────────────────

interface ToothCellProps {
  toothNumber: string;
  tooth: OdontogramTooth | undefined;
  size: 'permanent' | 'primary';
  offsetY: number;
  canRecord: boolean;
  onSelect: (toothNumber: string) => void;
}

function ToothCell({ toothNumber, tooth, size, offsetY, canRecord, onSelect }: ToothCellProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('sq') ? 'sq' : 'en';
  const condition = tooth && tooth.recorded && tooth.condition ? tooth.condition : null;
  const conditionLabel = condition ? t(CONDITION_LABEL_KEYS[condition]) : t('patient_file.not_recorded');

  const titleParts: string[] = [t('odontogram.tooth_title', { number: toothNumber }), conditionLabel];
  if (tooth?.procedure) titleParts.push(t(PROCEDURE_LABEL_KEYS[tooth.procedure]));
  if (tooth?.notes) titleParts.push(tooth.notes);
  if (tooth?.recorded_at) titleParts.push(t('odontogram.last_recorded', { date: formatRecordedDate(tooth.recorded_at, lang) }));
  const title = titleParts.join(' · ');

  const style = condition ? CONDITION_STYLES[condition] : UNRECORDED_STYLE;
  const dim = size === 'permanent' ? 'h-12 w-10 text-[11px]' : 'h-9 w-8 text-[10px]';
  const iconDim = size === 'permanent' ? 'h-3.5 w-3.5' : 'h-3 w-3';
  const base = 'relative flex flex-col items-center justify-center gap-0.5 rounded-lg border-2 font-mono font-bold leading-none transition ' + dim + ' ' + style;
  const cellStyle = { transform: 'translateY(' + offsetY + 'px)' };
  const inner = (
    <>
      <span>{toothNumber}</span>
      {condition === 'MISSING' || condition === 'EXTRACTED' ? <X className={iconDim} /> : null}
      {condition === 'IMPLANT' ? <Anchor className={iconDim} /> : null}
    </>
  );

  if (!canRecord) {
    return (
      <div title={title} aria-label={toothNumber + ' — ' + conditionLabel} className={base} style={cellStyle}>
        {inner}
      </div>
    );
  }
  return (
    <button
      type="button"
      title={title}
      aria-label={toothNumber + ' — ' + conditionLabel}
      onClick={() => onSelect(toothNumber)}
      className={base + ' cursor-pointer hover:ring-2 hover:ring-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-500'}
      style={cellStyle}
    >
      {inner}
    </button>
  );
}

// ─── One arch row (16 permanent or 10 primary teeth, split at the midline) ──

interface ArchRowProps {
  row: string[];
  toothMap: Map<string, OdontogramTooth>;
  size: 'permanent' | 'primary';
  curve: number;
  curveDir: 1 | -1;
  archLabel: string;
  canRecord: boolean;
  onSelect: (toothNumber: string) => void;
}

function ArchRow({ row, toothMap, size, curve, curveDir, archLabel, canRecord, onSelect }: ArchRowProps) {
  const { t } = useTranslation();
  const half = row.length / 2;
  const renderHalf = (teeth: string[], startIndex: number) =>
    teeth.map((toothNumber, i) => (
      <ToothCell
        key={toothNumber}
        toothNumber={toothNumber}
        tooth={toothMap.get(toothNumber)}
        size={size}
        offsetY={curveDir * archOffset(startIndex + i, row.length, curve)}
        canRecord={canRecord}
        onSelect={onSelect}
      />
    ));
  return (
    <div className="flex items-center gap-2">
      <span className="w-12 shrink-0 text-right text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">{archLabel}</span>
      <div className="flex flex-1 items-center justify-center gap-1 overflow-x-auto py-2">
        <span className="shrink-0 text-[10px] font-bold text-slate-400 dark:text-slate-500">{t('odontogram.side_r')}</span>
        <div className="flex items-center gap-1">{renderHalf(row.slice(0, half), 0)}</div>
        <span className="mx-1.5 h-10 shrink-0 border-l-2 border-dashed border-slate-200 dark:border-slate-700" aria-hidden="true" />
        <div className="flex items-center gap-1">{renderHalf(row.slice(half), half)}</div>
        <span className="shrink-0 text-[10px] font-bold text-slate-400 dark:text-slate-500">{t('odontogram.side_l')}</span>
      </div>
    </div>
  );
}

// ─── Legend ──────────────────────────────────────────────────────────────────

function OdontogramLegend() {
  const { t } = useTranslation();
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-800/30">
      <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">{t('odontogram.legend')}</p>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {ODONTOGRAM_CONDITIONS.map((condition) => (
          <span key={condition} className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <span className={'inline-block h-3.5 w-3.5 rounded border ' + CONDITION_STYLES[condition]} aria-hidden="true" />
            {t(CONDITION_LABEL_KEYS[condition])}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
          <span className={'inline-block h-3.5 w-3.5 rounded border ' + UNRECORDED_STYLE} aria-hidden="true" />
          {t('patient_file.not_recorded')}
        </span>
      </div>
    </div>
  );
}


// ─── Record/edit modal (DOCTOR + CLINIC_OWNER only) ─────────────────────────

interface ToothRecordModalProps {
  patientId: string;
  tooth: OdontogramTooth;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

function ToothRecordModal({ patientId, tooth, onClose, onSaved }: ToothRecordModalProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('sq') ? 'sq' : 'en';
  const [condition, setCondition] = useState<string>(tooth.recorded && tooth.condition ? tooth.condition : '');
  const [procedure, setProcedure] = useState<string>(tooth.procedure || '');
  const [notes, setNotes] = useState<string>(tooth.notes || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!condition || saving) return;
    setSaving(true);
    try {
      const payload: { condition: string; procedure?: string; notes?: string } = { condition };
      if (procedure) payload.procedure = procedure;
      const trimmedNotes = notes.trim();
      // Omitted fields clear the stored value on the backend (dto.notes ?? null).
      if (trimmedNotes) payload.notes = trimmedNotes;
      await apiClient.put('/emr/odontogram/' + patientId + '/' + tooth.tooth_number, payload);
      toast.success(t('odontogram.saved'));
      await onSaved();
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || t('odontogram.save_failed'));
    } finally {
      setSaving(false);
    }
  };

  const fieldClass = 'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white';

  return (
    <Modal isOpen onClose={() => !saving && onClose()} title={t('odontogram.tooth_title', { number: tooth.tooth_number })} maxWidth="max-w-md">
      <div className="space-y-4 p-6">
        {tooth.recorded && (
          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              {t('odontogram.current_state')}: {tooth.condition ? t(CONDITION_LABEL_KEYS[tooth.condition]) : '-'}
              {tooth.procedure ? ' · ' + t(PROCEDURE_LABEL_KEYS[tooth.procedure]) : ''}
            </p>
            {tooth.notes ? <p className="mt-1">{tooth.notes}</p> : null}
            {tooth.recorded_at ? (
              <p className="mt-1 text-slate-400">
                {t('odontogram.last_recorded', { date: formatRecordedDate(tooth.recorded_at, lang) })}
              </p>
            ) : null}
          </div>
        )}
        <label className="block">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('odontogram.condition_label')} *</span>
          <select value={condition} onChange={(e) => setCondition(e.target.value)} className={fieldClass}>
            <option value="">{t('odontogram.select_condition')}</option>
            {ODONTOGRAM_CONDITIONS.map((c) => (
              <option key={c} value={c}>{t(CONDITION_LABEL_KEYS[c])}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('odontogram.procedure_label')}</span>
          <select value={procedure} onChange={(e) => setProcedure(e.target.value)} className={fieldClass}>
            <option value="">{t('odontogram.procedures.NONE')}</option>
            {ODONTOGRAM_PROCEDURES.map((p) => (
              <option key={p} value={p}>{t(PROCEDURE_LABEL_KEYS[p])}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('odontogram.notes_label')}</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder={t('odontogram.notes_placeholder')}
            className={fieldClass + ' resize-none'}
          />
        </label>
        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <button onClick={onClose} disabled={saving} className="min-h-11 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
            {t('common.cancel')}
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !condition}
            className="min-h-11 inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('common.save')}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ─── Main chart component ────────────────────────────────────────────────────

export default function OdontogramChart({ patientId, canEdit = false, headingKey = 'odontogram.title' }: {
  patientId: string;
  /** Surface hint that recording is allowed here; the role gate below still applies. */
  canEdit?: boolean;
  /** i18n key for the section heading (defaults to the odontogram title). */
  headingKey?: string;
}) {
  const { t } = useTranslation();
  const { user } = useSessionStore();
  // Role gate mirroring the backend @Roles gate: only DOCTOR and CLINIC_OWNER record teeth.
  const canRecord = canEdit && (user?.role === 'DOCTOR' || user?.role === 'CLINIC_OWNER');

  const [teeth, setTeeth] = useState<OdontogramTooth[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedToothNumber, setSelectedToothNumber] = useState<string | null>(null);

  const fetchChart = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get('/emr/odontogram/' + patientId);
      const data = res.data?.data || res.data;
      setTeeth(Array.isArray(data?.teeth) ? (data.teeth as OdontogramTooth[]) : []);
    } catch (err: any) {
      setError(err.response?.data?.message || t('odontogram.load_failed'));
    } finally {
      setLoading(false);
    }
  }, [patientId, t]);

  useEffect(() => {
    fetchChart();
  }, [fetchChart]);

  const toothMap = useMemo(() => new Map(teeth.map((tooth) => [tooth.tooth_number, tooth])), [teeth]);
  const recordedCount = teeth.filter((tooth) => tooth.recorded).length;
  const selectedTooth = selectedToothNumber ? toothMap.get(selectedToothNumber) : undefined;

  return (
    <section className="space-y-5 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
            <Smile className="h-5 w-5 text-sky-500" />
            {t(headingKey)}
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('odontogram.description')}</p>
        </div>
        {!loading && !error && teeth.length > 0 && (
          <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700 dark:bg-sky-950/40 dark:text-sky-300">
            {t('odontogram.summary', { recorded: recordedCount, total: teeth.length || ALL_FDI_TEETH.length })}
          </span>
        )}
      </div>

      {!canRecord && (
        <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
          {t('odontogram.readonly_notice')}
        </p>
      )}

      {loading ? (
        <div className="flex h-48 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-sky-600" />
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-600 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchChart}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-100 dark:border-red-800 dark:bg-slate-900"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t('common.retry')}
          </button>
        </div>
      ) : (
        <>
          <OdontogramLegend />
          <div className="space-y-6">
            <div>
              <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('odontogram.permanent_dentition')}
              </h3>
              <div className="space-y-1">
                <ArchRow
                  row={UPPER_PERMANENT_ROW}
                  toothMap={toothMap}
                  size="permanent"
                  curve={0.35}
                  curveDir={-1}
                  archLabel={t('odontogram.upper_arch')}
                  canRecord={canRecord}
                  onSelect={setSelectedToothNumber}
                />
                <ArchRow
                  row={LOWER_PERMANENT_ROW}
                  toothMap={toothMap}
                  size="permanent"
                  curve={0.35}
                  curveDir={1}
                  archLabel={t('odontogram.lower_arch')}
                  canRecord={canRecord}
                  onSelect={setSelectedToothNumber}
                />
              </div>
            </div>
            <div>
              <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('odontogram.primary_dentition')}
              </h3>
              <div className="space-y-1">
                <ArchRow
                  row={UPPER_PRIMARY_ROW}
                  toothMap={toothMap}
                  size="primary"
                  curve={0.6}
                  curveDir={-1}
                  archLabel={t('odontogram.upper_arch')}
                  canRecord={canRecord}
                  onSelect={setSelectedToothNumber}
                />
                <ArchRow
                  row={LOWER_PRIMARY_ROW}
                  toothMap={toothMap}
                  size="primary"
                  curve={0.6}
                  curveDir={1}
                  archLabel={t('odontogram.lower_arch')}
                  canRecord={canRecord}
                  onSelect={setSelectedToothNumber}
                />
              </div>
            </div>
          </div>
          {canRecord && recordedCount === 0 && (
            <p className="text-xs text-slate-400">{t('odontogram.click_hint')}</p>
          )}
        </>
      )}

      {selectedTooth && canRecord && (
        <ToothRecordModal
          patientId={patientId}
          tooth={selectedTooth}
          onClose={() => setSelectedToothNumber(null)}
          onSaved={fetchChart}
        />
      )}
    </section>
  );
}
