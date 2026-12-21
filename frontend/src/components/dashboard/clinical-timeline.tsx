'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import apiClient from '@/lib/api-client';
import { formatDateTime, formatDate } from '@/lib/date-format';
import SoapTemplateSummary from './soap-template-summary';
import {
  Calendar, FileText, Pill, Receipt, File, Clock, Activity, FlaskConical,
  Microscope, Stethoscope, Syringe, ShieldAlert, HeartPulse, AlertTriangle,
  ChevronDown, ChevronUp, Search, Filter, X, Loader2, ArrowLeftRight,
  Plus, Minus, Equal, Stethoscope as StethoscopeIcon, FileCheck2,
  Image as ImageIcon, Droplet, ClipboardList, TrendingUp, TrendingDown,
} from 'lucide-react';

// ─── Types ──────────────────────────────────────────────────────────────

interface TimelineEvent {
  id: string;
  record_id: string;
  type: string;
  title: string;
  description: string;
  occurred_at: string;
  doctor_name: string | null;
  status: string | null;
  summary: string;
  meta: Record<string, any>;
  href: string;
}

interface TimelineResponse {
  data: TimelineEvent[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

interface VisitSummary {
  visit_id: string;
  soap_note_id: string;
  date: string;
  doctor_name: string;
  chief_complaint: string;
  diagnoses: { icd10_code: string; description: string; severity?: string; status: string }[];
  visit_summary: string;
}

interface VisitDetail {
  visit_id: string;
  date: string;
  doctor_name: string;
  doctor_specialization: string | null;
  chief_complaint: string;
  soap_note: {
    subjective: string;
    objective: string;
    assessment: string;
    plan: string;
    follow_up_date: string | null;
    // Clinical template linkage — present when the visit detail endpoint exposes it.
    template_id?: string | null;
    template_version?: number | null;
    template_data?: Record<string, string | number | boolean> | null;
  };
  diagnoses: { icd10_code: string; description: string; severity?: string; status: string }[];
  vital_signs: {
    systolic_bp?: number; diastolic_bp?: number; heart_rate?: number;
    weight_kg?: number; height_cm?: number; body_temp_c?: number; oxygen_saturation?: number;
  } | null;
  prescriptions: { id: string; items: { medication_name: string; dosage: string; frequency: string; duration_days: number; instructions?: string }[] }[];
  lab_requests: any[];
  lab_results: any[];
  imaging: any[];
  documents: any[];
  follow_up_instructions: string;
}

interface ClinicalSummary {
  latest_diagnosis: { icd10_code: string; description: string; date: string } | null;
  latest_medications: { name: string; dosage: string }[];
  allergies: { allergen: string; severity: string }[];
  chronic_diseases: string[];
  blood_type: string | null;
  last_visit_date: string | null;
  next_appointment: { date: string; doctor_name: string; reason: string } | null;
}

// ─── Color & Icon Config ─────────────────────────────────────────────────

const TYPE_CONFIG: Record<string, { icon: any; labelEn: string; labelSq: string; borderColor: string; bgColor: string; textColor: string; dotColor: string }> = {
  appointment:       { icon: Calendar,       labelEn: 'Appointment',        labelSq: 'Takim',            borderColor: 'border-l-blue-500',    bgColor: 'bg-blue-50 dark:bg-blue-950/30',    textColor: 'text-blue-600 dark:text-blue-400',    dotColor: 'bg-blue-500' },
  clinical_visit:    { icon: Stethoscope,    labelEn: 'Clinical Visit',      labelSq: 'Vizitë Klinike',   borderColor: 'border-l-green-500',   bgColor: 'bg-green-50 dark:bg-green-950/30',   textColor: 'text-green-600 dark:text-green-400',  dotColor: 'bg-green-500' },
  soap_note:         { icon: FileText,       labelEn: 'SOAP Note',           labelSq: 'Shënim SOAP',      borderColor: 'border-l-indigo-500',  bgColor: 'bg-indigo-50 dark:bg-indigo-950/30', textColor: 'text-indigo-600 dark:text-indigo-400', dotColor: 'bg-indigo-500' },
  diagnosis:         { icon: ClipboardList,  labelEn: 'Diagnosis',           labelSq: 'Diagnozë',         borderColor: 'border-l-indigo-500',  bgColor: 'bg-indigo-50 dark:bg-indigo-950/30', textColor: 'text-indigo-600 dark:text-indigo-400', dotColor: 'bg-indigo-500' },
  prescription:      { icon: Pill,           labelEn: 'Prescription',        labelSq: 'Recetë',            borderColor: 'border-l-amber-500',   bgColor: 'bg-amber-50 dark:bg-amber-950/30',   textColor: 'text-amber-600 dark:text-amber-400', dotColor: 'bg-amber-500' },
  lab_order:         { icon: FlaskConical,   labelEn: 'Lab Order',           labelSq: 'Kërkesë Lab',       borderColor: 'border-l-purple-500',  bgColor: 'bg-purple-50 dark:bg-purple-950/30', textColor: 'text-purple-600 dark:text-purple-400', dotColor: 'bg-purple-500' },
  lab_result:        { icon: FlaskConical,   labelEn: 'Lab Result',          labelSq: 'Rezultat Lab',      borderColor: 'border-l-purple-500',  bgColor: 'bg-purple-50 dark:bg-purple-950/30', textColor: 'text-purple-600 dark:text-purple-400', dotColor: 'bg-purple-500' },
  imaging_order:     { icon: ImageIcon,      labelEn: 'Imaging Order',       labelSq: 'Imazheri',          borderColor: 'border-l-teal-500',    bgColor: 'bg-teal-50 dark:bg-teal-950/30',     textColor: 'text-teal-600 dark:text-teal-400',   dotColor: 'bg-teal-500' },
  imaging_result:    { icon: ImageIcon,      labelEn: 'Imaging Result',      labelSq: 'Rezultat Imazheri', borderColor: 'border-l-teal-500',    bgColor: 'bg-teal-50 dark:bg-teal-950/30',     textColor: 'text-teal-600 dark:text-teal-400',   dotColor: 'bg-teal-500' },
  document:          { icon: File,           labelEn: 'Document',            labelSq: 'Dokument',          borderColor: 'border-l-slate-400',   bgColor: 'bg-slate-50 dark:bg-slate-800/40',   textColor: 'text-slate-600 dark:text-slate-400', dotColor: 'bg-slate-400' },
  invoice:           { icon: Receipt,         labelEn: 'Invoice',             labelSq: 'Faturë',            borderColor: 'border-l-emerald-500', bgColor: 'bg-emerald-50 dark:bg-emerald-950/30', textColor: 'text-emerald-600 dark:text-emerald-400', dotColor: 'bg-emerald-500' },
  payment:           { icon: Receipt,        labelEn: 'Payment',             labelSq: 'Pagesë',            borderColor: 'border-l-emerald-500', bgColor: 'bg-emerald-50 dark:bg-emerald-950/30', textColor: 'text-emerald-600 dark:text-emerald-400', dotColor: 'bg-emerald-500' },
  vaccination:       { icon: Syringe,        labelEn: 'Vaccination',          labelSq: 'Vaksinim',          borderColor: 'border-l-pink-500',    bgColor: 'bg-pink-50 dark:bg-pink-950/30',     textColor: 'text-pink-600 dark:text-pink-400',   dotColor: 'bg-pink-500' },
  procedure:         { icon: HeartPulse,     labelEn: 'Procedure',           labelSq: 'Procedurë',         borderColor: 'border-l-pink-500',    bgColor: 'bg-pink-50 dark:bg-pink-950/30',     textColor: 'text-pink-600 dark:text-pink-400',   dotColor: 'bg-pink-500' },
  allergy_update:    { icon: ShieldAlert,    labelEn: 'Allergy Update',      labelSq: 'Alergji',            borderColor: 'border-l-red-500',     bgColor: 'bg-red-50 dark:bg-red-950/30',       textColor: 'text-red-600 dark:text-red-400',     dotColor: 'bg-red-500' },
  chronic_condition: { icon: AlertTriangle, labelEn: 'Chronic Condition',   labelSq: 'Sëmundje Kronike',  borderColor: 'border-l-rose-500',    bgColor: 'bg-rose-50 dark:bg-rose-950/30',     textColor: 'text-rose-600 dark:text-rose-400',   dotColor: 'bg-rose-500' },
  vital_signs:       { icon: Activity,       labelEn: 'Vital Signs',         labelSq: 'Shenja Vitale',     borderColor: 'border-l-cyan-500',    bgColor: 'bg-cyan-50 dark:bg-cyan-950/30',     textColor: 'text-cyan-600 dark:text-cyan-400',   dotColor: 'bg-cyan-500' },
};

const STATUS_COLORS: Record<string, string> = {
  COMPLETED: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400',
  BOOKED: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400',
  CANCELLED: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400',
  NO_SHOW: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400',
  CHECKED_IN: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400',
  IN_CONSULTATION: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-400',
  ORDERED: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400',
  SAMPLE_COLLECTED: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400',
  PROCESSING: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-400',
  DRAFT: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400',
  PAID: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400',
  SENT: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400',
  ACTIVE: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400',
  RESOLVED: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400',
  CHRONIC: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-400',
  MILD: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-400',
  MODERATE: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-400',
  SEVERE: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400',
  FATAL: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400',
};

const ALLERGY_SEVERITY_COLORS: Record<string, string> = {
  MILD: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-400',
  MODERATE: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-400',
  SEVERE: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400',
  FATAL: 'bg-red-900 text-white dark:bg-red-950',
};

// ─── Main Component ──────────────────────────────────────────────────────

export function ClinicalTimeline({ patientId, lang }: { patientId: string; lang: string }) {
  const { t } = useTranslation();
  const isSq = lang === 'sq';

  // Timeline state
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  // Filter state
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [doctorId, setDoctorId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Visit state
  const [visits, setVisits] = useState<VisitSummary[]>([]);
  const [selectedVisit, setSelectedVisit] = useState<string | null>(null);
  const [compareMode, setCompareMode] = useState(false);
  const [compareSelection, setCompareSelection] = useState<string[]>([]);
  const [compareData, setCompareData] = useState<any>(null);
  const [compareLoading, setCompareLoading] = useState(false);

  // Summary state
  const [summary, setSummary] = useState<ClinicalSummary | null>(null);

  // Expanded card state
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [expandedDetail, setExpandedDetail] = useState<VisitDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Sentinel ref for infinite scroll
  const sentinelRef = useRef<HTMLDivElement>(null);

  // ─── Debounce search ─────────────────────────────────────────────────────
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  // ─── Fetch timeline ─────────────────────────────────────────────────────
  const fetchTimeline = useCallback(async (pageNum: number = 1, append: boolean = false) => {
    if (pageNum === 1 && !append) setLoading(true);
    else setLoadingMore(true);

    try {
      const params: Record<string, string> = { page: String(pageNum), limit: '20' };
      if (debouncedSearch) params.search = debouncedSearch;
      if (selectedTypes.length > 0) params.type = selectedTypes.join(',');
      if (doctorId) params.doctor_id = doctorId;
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;
      if (statusFilter) params.status = statusFilter;

      const res = await apiClient.get(`/patients/${patientId}/timeline`, { params });
      const payload = res.data?.data ? res.data : res;
      const newEvents = payload.data || [];
      const meta = payload.meta || { page: 1, limit: 20, total: 0, totalPages: 0 };

      setEvents(prev => append ? [...prev, ...newEvents] : newEvents);
      setPage(meta.page);
      setTotalPages(meta.totalPages);
      setTotal(meta.total);
    } catch (err) {
      console.error('Timeline fetch error:', err);
      if (!append) setEvents([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [patientId, debouncedSearch, selectedTypes, doctorId, dateFrom, dateTo, statusFilter]);

  // ─── Fetch visits ────────────────────────────────────────────────────────
  const fetchVisits = useCallback(async () => {
    try {
      const res = await apiClient.get(`/patients/${patientId}/visits`);
      const payload = res.data?.data ? res.data : res;
      setVisits(payload.data || []);
    } catch (err) {
      console.error('Visits fetch error:', err);
      setVisits([]);
    }
  }, [patientId]);

  // ─── Fetch clinical summary ──────────────────────────────────────────────
  const fetchSummary = useCallback(async () => {
    try {
      const res = await apiClient.get(`/patients/${patientId}/clinical-summary`);
      const payload = res.data?.data ? res.data : res;
      setSummary(payload.data || payload);
    } catch (err) {
      console.error('Summary fetch error:', err);
    }
  }, [patientId]);

  // Initial fetch
  useEffect(() => {
    fetchTimeline(1);
    fetchVisits();
    fetchSummary();
  }, []); // eslint-disable-line

  // Refetch when filters change
  useEffect(() => {
    fetchTimeline(1);
  }, [debouncedSearch, selectedTypes, doctorId, dateFrom, dateTo, statusFilter]); // eslint-disable-line

  // ─── Load more ───────────────────────────────────────────────────────────
  const loadMore = useCallback(() => {
    if (page < totalPages && !loadingMore) {
      fetchTimeline(page + 1, true);
    }
  }, [page, totalPages, loadingMore, fetchTimeline]);

  // Infinite scroll via IntersectionObserver
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && page < totalPages && !loadingMore && !loading) {
          loadMore();
        }
      },
      { rootMargin: '100px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [page, totalPages, loadingMore, loading, loadMore]);

  // ─── Toggle type filter ──────────────────────────────────────────────────
  const toggleType = (type: string) => {
    setSelectedTypes(prev =>
      prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
    );
  };

  // ─── Clear filters ────────────────────────────────────────────────────────
  const clearFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setSelectedTypes([]);
    setDoctorId('');
    setDateFrom('');
    setDateTo('');
    setStatusFilter('');
  };

  const hasActiveFilters = debouncedSearch || selectedTypes.length > 0 || doctorId || dateFrom || dateTo || statusFilter;

  // ─── Toggle card expansion ─────────────────────────────────────────────────
  const toggleExpand = async (event: TimelineEvent) => {
    if (expandedId === event.id) {
      setExpandedId(null);
      setExpandedDetail(null);
      return;
    }

    setExpandedId(event.id);
    setExpandedDetail(null);

    // For clinical visits, fetch full visit detail
    if (event.type === 'clinical_visit' || event.type === 'soap_note') {
      setDetailLoading(true);
      try {
        const visitId = event.record_id;
        const res = await apiClient.get(`/patients/${patientId}/visits/${visitId}`);
        const payload = res.data?.data ? res.data : res;
        setExpandedDetail(payload.data || payload);
      } catch (err) {
        console.error('Visit detail fetch error:', err);
      } finally {
        setDetailLoading(false);
      }
    }
  };

  // ─── Visit card click ──────────────────────────────────────────────────────
  const handleVisitClick = async (visitId: string) => {
    if (compareMode) {
      setCompareSelection(prev =>
        prev.includes(visitId)
          ? prev.filter(id => id !== visitId)
          : prev.length < 2 ? [...prev, visitId] : prev
      );
      return;
    }
    setSelectedVisit(visitId);
  };

  // ─── Compare visits ─────────────────────────────────────────────────────────
  const handleCompare = async () => {
    if (compareSelection.length !== 2) return;
    setCompareLoading(true);
    try {
      const res = await apiClient.get(`/patients/${patientId}/visits/compare`, {
        params: { visit1: compareSelection[0], visit2: compareSelection[1] },
      });
      const payload = res.data?.data ? res.data : res;
      setCompareData(payload.data || payload);
    } catch (err) {
      console.error('Compare fetch error:', err);
    } finally {
      setCompareLoading(false);
    }
  };

  const fmtDateTime = (val: string) => {
    if (!val) return '-';
    return formatDateTime(val);
  };
  const fmtDate = (val: string) => {
    if (!val) return '-';
    return formatDate(val);
  };

  // ─── Unique doctors from events ─────────────────────────────────────────────
  const doctorOptions = useMemo(() => {
    const doctors = new Map<string, string>();
    events.forEach(e => {
      if (e.doctor_name) doctors.set(e.doctor_name, e.doctor_name);
    });
    visits.forEach(v => {
      if (v.doctor_name) doctors.set(v.doctor_name, v.doctor_name);
    });
    return Array.from(doctors.values());
  }, [events, visits]);

  // ─── Unique statuses from events ────────────────────────────────────────────
  const statusOptions = useMemo(() => {
    const statuses = new Set<string>();
    events.forEach(e => { if (e.status) statuses.add(e.status); });
    return Array.from(statuses);
  }, [events]);

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════════════

  return (
    <div className="space-y-4">
      {/* ─── A. Sticky Patient Summary Bar ───────────────────────────────────── */}
      <StickySummary summary={summary} isSq={isSq} fmtDate={fmtDate} />

      {/* ─── B. Previous Visits Quick Access ──────────────────────────────────── */}
      <PreviousVisits
        visits={visits}
        isSq={isSq}
        fmtDate={fmtDate}
        compareMode={compareMode}
        setCompareMode={setCompareMode}
        compareSelection={compareSelection}
        setCompareSelection={setCompareSelection}
        onVisitClick={handleVisitClick}
        onCompare={handleCompare}
        compareLoading={compareLoading}
      />

      {/* ─── Compare Modal ────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {compareData && (
          <CompareModal data={compareData} onClose={() => { setCompareData(null); setCompareSelection([]); setCompareMode(false); }} isSq={isSq} fmtDate={fmtDate} />
        )}
      </AnimatePresence>

      {/* ─── Visit Detail Drawer ──────────────────────────────────────────────── */}
      <VisitDetailDrawer
        patientId={patientId}
        visitId={selectedVisit}
        onClose={() => setSelectedVisit(null)}
        isSq={isSq}
        fmtDate={fmtDate}
        fmtDateTime={fmtDateTime}
      />

      {/* ─── D. Search & Filter Controls ────────────────────────────────────────── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden">
        <div className="px-4 py-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={isSq ? 'Kërko diagnozë, medikament, mjek...' : 'Search diagnosis, medication, doctor...'}
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`px-3 py-2 text-sm font-medium rounded-lg border transition-colors flex items-center gap-1.5 ${showFilters ? 'bg-sky-50 dark:bg-sky-950/30 text-sky-600 border-sky-200 dark:border-sky-800' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'}`}
          >
            <Filter className="h-4 w-4" />
            {isSq ? 'Filtra' : 'Filters'}
            {hasActiveFilters && <span className="ml-1 h-2 w-2 rounded-full bg-sky-500" />}
          </button>
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="px-2.5 py-2 text-sm text-slate-500 hover:text-red-500 transition-colors"
              title={isSq ? 'Pastro filtra' : 'Clear filters'}
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 ml-auto">
            {total} {isSq ? 'ngjarje' : 'events'}
          </span>
        </div>

        {/* Expandable filters */}
        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden border-t border-slate-100 dark:border-slate-800"
            >
              <div className="px-4 py-3 space-y-3">
                {/* Date range */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 w-20">{isSq ? 'Periudha:' : 'Date range:'}</span>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={e => setDateFrom(e.target.value)}
                    className="px-2 py-1 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                  <span className="text-slate-400 text-sm">→</span>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={e => setDateTo(e.target.value)}
                    className="px-2 py-1 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                {/* Doctor filter */}
                {doctorOptions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 w-20">{isSq ? 'Mjeku:' : 'Doctor:'}</span>
                    <select
                      value={doctorId}
                      onChange={e => setDoctorId(e.target.value)}
                      className="px-2 py-1 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    >
                      <option value="">{isSq ? 'Të gjithë' : 'All doctors'}</option>
                      {doctorOptions.map(doc => (
                        <option key={doc} value={doc}>{doc}</option>
                      ))}
                    </select>
                  </div>
                )}
                {/* Status filter */}
                {statusOptions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 w-20">{isSq ? 'Statusi:' : 'Status:'}</span>
                    <select
                      value={statusFilter}
                      onChange={e => setStatusFilter(e.target.value)}
                      className="px-2 py-1 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    >
                      <option value="">{isSq ? 'Të gjitha' : 'All statuses'}</option>
                      {statusOptions.map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                )}
                {/* Event type chips */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 w-20">{isSq ? 'Lloji:' : 'Type:'}</span>
                  {Object.entries(TYPE_CONFIG).map(([type, config]) => {
                    const isSelected = selectedTypes.includes(type);
                    const Icon = config.icon;
                    return (
                      <button
                        key={type}
                        onClick={() => toggleType(type)}
                        className={`px-2 py-1 text-xs font-medium rounded-full border transition-all flex items-center gap-1 ${
                          isSelected
                            ? `${config.bgColor} ${config.textColor} border-transparent ring-2 ring-offset-1 ring-current`
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        <Icon className="h-3 w-3" />
                        {isSq ? config.labelSq : config.labelEn}
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ─── C. Timeline Cards ───────────────────────────────────────────────────── */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <Clock className="w-4 h-4 text-sky-500" />
              {isSq ? 'Kronologjia Klinike' : 'Clinical Timeline'}
            </h2>
          </div>
        </div>

        {loading ? (
          <div className="px-6 py-10 flex items-center justify-center">
            <Loader2 className="h-8 w-8 text-sky-500 animate-spin" />
          </div>
        ) : events.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <Clock className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
            <p className="mt-3 text-sm font-medium text-slate-900 dark:text-white">
              {isSq ? 'Nuk ka ngjarje në kronologji' : 'No timeline events'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {isSq ? 'Aktiviteti klinik do të shfaqet këtu.' : 'Clinical activity will appear here.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {events.map((event) => {
              const config = TYPE_CONFIG[event.type] || TYPE_CONFIG.document;
              const Icon = config.icon;
              const isExpanded = expandedId === event.id;
              return (
                <div
                  key={event.id}
                  className={`border-l-4 ${config.borderColor} ${config.bgColor} hover:bg-opacity-70 transition-colors`}
                >
                  <div
                    className="px-6 py-4 flex gap-4 cursor-pointer"
                    onClick={() => toggleExpand(event)}
                  >
                    <div className={`mt-1 h-10 w-10 rounded-xl ${config.bgColor} ${config.textColor} flex items-center justify-center flex-shrink-0`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">{event.title}</p>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${config.bgColor} ${config.textColor}`}>
                          {isSq ? config.labelSq : config.labelEn}
                        </span>
                        {event.status && (
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${STATUS_COLORS[event.status] || 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}`}>
                            {event.status}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 line-clamp-2">{event.description}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {fmtDateTime(event.occurred_at)}
                        </span>
                        {event.doctor_name && (
                          <span className="flex items-center gap-1">
                            <StethoscopeIcon className="h-3 w-3" />
                            {event.doctor_name}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center self-center">
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                  </div>

                  {/* Expanded detail */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="px-6 pb-4 pl-20">
                          {detailLoading ? (
                            <div className="flex items-center gap-2 py-4">
                              <Loader2 className="h-4 w-4 text-sky-500 animate-spin" />
                              <span className="text-sm text-slate-500">{isSq ? 'Po ngarkohen detajet...' : 'Loading details...'}</span>
                            </div>
                          ) : expandedDetail ? (
                            <ExpandedVisitDetail detail={expandedDetail} isSq={isSq} fmtDate={fmtDate} fmtDateTime={fmtDateTime} />
                          ) : (
                            <ExpandedEventDetail event={event} isSq={isSq} />
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}

        {/* Load more / infinite scroll sentinel */}
        {!loading && events.length > 0 && (
          <div ref={sentinelRef} className="px-6 py-4 flex items-center justify-center">
            {loadingMore ? (
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                {isSq ? 'Po ngarkohen më shumë...' : 'Loading more...'}
              </div>
            ) : page < totalPages ? (
              <button
                onClick={loadMore}
                className="px-4 py-2 text-sm font-medium text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/30 rounded-lg transition-colors"
              >
                {isSq ? 'Ngarko më shumë' : 'Load More'}
              </button>
            ) : (
              <span className="text-xs text-slate-400">{isSq ? 'Nuk ka më ngjarje' : 'No more events'}</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// SUB-COMPONENTS
// ═════════════════════════════════════════════════════════════════════════════

// ─── A. Sticky Patient Summary Bar ───────────────────────────────────────────
function StickySummary({ summary, isSq, fmtDate }: { summary: ClinicalSummary | null; isSq: boolean; fmtDate: (v: string) => string }) {
  if (!summary) return null;

  return (
    <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 shadow-sm">
      <div className="px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {/* Latest Diagnosis */}
          <div className="flex items-center gap-1.5">
            <ClipboardList className="h-4 w-4 text-indigo-500 flex-shrink-0" />
            <div>
              <span className="text-[10px] font-semibold uppercase text-slate-400 block leading-none">{isSq ? 'Diagnoza' : 'Diagnosis'}</span>
              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                {summary.latest_diagnosis ? `${summary.latest_diagnosis.icd10_code} ${summary.latest_diagnosis.description}` : (isSq ? 'Asnjë' : 'None')}
              </span>
            </div>
          </div>

          {/* Medications */}
          {summary.latest_medications.length > 0 && (
            <div className="flex items-center gap-1.5">
              <Pill className="h-4 w-4 text-amber-500 flex-shrink-0" />
              <div>
                <span className="text-[10px] font-semibold uppercase text-slate-400 block leading-none">{isSq ? 'Barna' : 'Medications'}</span>
                <div className="flex flex-wrap gap-1">
                  {summary.latest_medications.slice(0, 3).map((med, i) => (
                    <span key={i} className="text-xs font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 rounded px-1.5 py-0.5">
                      {med.name} {med.dosage}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Allergies */}
          {summary.allergies.length > 0 && (
            <div className="flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 text-red-500 flex-shrink-0" />
              <div>
                <span className="text-[10px] font-semibold uppercase text-slate-400 block leading-none">{isSq ? 'Alergjitë' : 'Allergies'}</span>
                <div className="flex flex-wrap gap-1">
                  {summary.allergies.map((allergy, i) => (
                    <span key={i} className={`text-xs font-medium rounded px-1.5 py-0.5 ${ALLERGY_SEVERITY_COLORS[allergy.severity] || 'bg-slate-100 text-slate-600'}`}>
                      {allergy.allergen}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Chronic Diseases */}
          {summary.chronic_diseases.length > 0 && (
            <div className="flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-rose-500 flex-shrink-0" />
              <div>
                <span className="text-[10px] font-semibold uppercase text-slate-400 block leading-none">{isSq ? 'Kronike' : 'Chronic'}</span>
                <span className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                  {summary.chronic_diseases.join(', ')}
                </span>
              </div>
            </div>
          )}

          {/* Blood Type */}
          {summary.blood_type && (
            <div className="flex items-center gap-1.5">
              <Droplet className="h-4 w-4 text-red-500 flex-shrink-0" />
              <div>
                <span className="text-[10px] font-semibold uppercase text-slate-400 block leading-none">{isSq ? 'Gjaku' : 'Blood'}</span>
                <span className="text-xs font-bold text-red-600 dark:text-red-400">{summary.blood_type}</span>
              </div>
            </div>
          )}

          {/* Last Visit */}
          {summary.last_visit_date && (
            <div className="flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-slate-400 flex-shrink-0" />
              <div>
                <span className="text-[10px] font-semibold uppercase text-slate-400 block leading-none">{isSq ? 'Vizita e fundit' : 'Last visit'}</span>
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{fmtDate(summary.last_visit_date)}</span>
              </div>
            </div>
          )}

          {/* Next Appointment */}
          {summary.next_appointment && (
            <div className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-blue-500 flex-shrink-0" />
              <div>
                <span className="text-[10px] font-semibold uppercase text-slate-400 block leading-none">{isSq ? 'Takimi tjetër' : 'Next appt'}</span>
                <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                  {fmtDate(summary.next_appointment.date)} — {summary.next_appointment.doctor_name}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── B. Previous Visits Quick Access ──────────────────────────────────────────
function PreviousVisits({
  visits, isSq, fmtDate, compareMode, setCompareMode, compareSelection, setCompareSelection,
  onVisitClick, onCompare, compareLoading
}: {
  visits: VisitSummary[]; isSq: boolean; fmtDate: (v: string) => string;
  compareMode: boolean; setCompareMode: (v: boolean) => void;
  compareSelection: string[]; setCompareSelection: (v: string[]) => void;
  onVisitClick: (id: string) => void; onCompare: () => void; compareLoading: boolean;
}) {
  if (visits.length === 0) return null;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
            {isSq ? 'Vizitat e Mëparshme' : 'Previous Visits'}
          </h2>
          <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
            {visits.length}
          </span>
        </div>
        {visits.length >= 2 && (
          <button
            onClick={() => {
              if (compareMode) {
                setCompareSelection([]);
              }
              setCompareMode(!compareMode);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors flex items-center gap-1.5 ${
              compareMode
                ? 'bg-sky-50 dark:bg-sky-950/30 text-sky-600 border-sky-200 dark:border-sky-800'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            {isSq ? 'Krahaso' : 'Compare'}
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <div className="flex gap-3 px-6 py-4 min-w-min">
          {visits.map((visit) => {
            const isSelected = compareSelection.includes(visit.visit_id);
            const primaryDx = visit.diagnoses?.[0];
            return (
              <button
                key={visit.visit_id}
                onClick={() => onVisitClick(visit.visit_id)}
                className={`flex-shrink-0 w-56 text-left p-3 rounded-xl border transition-all ${
                  compareMode && isSelected
                    ? 'border-sky-400 bg-sky-50 dark:bg-sky-950/30 ring-2 ring-sky-400'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 hover:border-sky-300 dark:hover:border-sky-700'
                }`}
              >
                <div className="text-xs font-bold text-slate-900 dark:text-white">{fmtDate(visit.date)}</div>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">{visit.doctor_name}</div>
                {primaryDx && (
                  <div className="mt-2">
                    <span className="text-[10px] font-semibold uppercase text-slate-400">{isSq ? 'Diagnoza' : 'Diagnosis'}</span>
                    <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                      {primaryDx.icd10_code} {primaryDx.description}
                    </p>
                  </div>
                )}
                {compareMode && (
                  <div className="mt-2 flex items-center gap-1">
                    <div className={`h-4 w-4 rounded border-2 flex items-center justify-center ${
                      isSelected ? 'bg-sky-500 border-sky-500' : 'border-slate-300 dark:border-slate-600'
                    }`}>
                      {isSelected && <span className="text-white text-[10px]">✓</span>}
                    </div>
                    <span className="text-[10px] text-slate-500">{isSq ? 'Zgjidh për krahasim' : 'Select to compare'}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Compare action bar */}
      {compareMode && compareSelection.length > 0 && (
        <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <span className="text-xs text-slate-500">
            {compareSelection.length}/2 {isSq ? 'të zgjedhura' : 'selected'}
          </span>
          <button
            onClick={onCompare}
            disabled={compareSelection.length !== 2 || compareLoading}
            className="px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center gap-1.5"
          >
            {compareLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowLeftRight className="h-3.5 w-3.5" />}
            {isSq ? 'Krahaso Vizitat' : 'Compare Visits'}
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Expanded Visit Detail (inline) ────────────────────────────────────────────
function ExpandedVisitDetail({ detail, isSq, fmtDate, fmtDateTime }: { detail: VisitDetail; isSq: boolean; fmtDate: (v: string) => string; fmtDateTime: (v: string) => string }) {
  return (
    <div className="space-y-3 bg-white dark:bg-slate-900 rounded-lg border border-slate-100 dark:border-slate-800 p-4">
      {/* Chief Complaint */}
      {detail.chief_complaint && (
        <div>
          <span className="text-xs font-semibold text-slate-400 uppercase">{isSq ? 'Ankesa Kryesore' : 'Chief Complaint'}</span>
          <p className="mt-0.5 text-sm text-slate-900 dark:text-white">{detail.chief_complaint}</p>
        </div>
      )}

      {/* SOAP Note */}
      {detail.soap_note && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <span className="text-xs font-semibold text-indigo-500 uppercase">S</span>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{detail.soap_note.subjective}</p>
          </div>
          <div>
            <span className="text-xs font-semibold text-indigo-500 uppercase">O</span>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{detail.soap_note.objective}</p>
          </div>
          <div>
            <span className="text-xs font-semibold text-indigo-500 uppercase">A</span>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{detail.soap_note.assessment}</p>
          </div>
          <div>
            <span className="text-xs font-semibold text-indigo-500 uppercase">P</span>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{detail.soap_note.plan}</p>
          </div>
        </div>
      )}

      {/* Clinical template linkage (read-only) */}
      {detail.soap_note && (detail.soap_note.template_id || detail.soap_note.template_data) && (
        <SoapTemplateSummary
          templateId={detail.soap_note.template_id}
          templateVersion={detail.soap_note.template_version}
          templateData={detail.soap_note.template_data}
        />
      )}

      {/* Diagnoses */}
      {detail.diagnoses?.length > 0 && (
        <div>
          <span className="text-xs font-semibold text-slate-400 uppercase">{isSq ? 'Diagnozat' : 'Diagnoses'}</span>
          <div className="mt-1 flex flex-wrap gap-1">
            {detail.diagnoses.map((dx, i) => (
              <span key={i} className="text-xs font-medium text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/30 rounded px-2 py-0.5">
                {dx.icd10_code} {dx.description}
                {dx.severity && ` (${dx.severity})`}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Vitals */}
      {detail.vital_signs && (
        <div>
          <span className="text-xs font-semibold text-slate-400 uppercase">{isSq ? 'Shenjat Vitale' : 'Vital Signs'}</span>
          <div className="mt-1 grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
            {detail.vital_signs.systolic_bp && <div className="text-slate-600 dark:text-slate-300">BP: {detail.vital_signs.systolic_bp}/{detail.vital_signs.diastolic_bp}</div>}
            {detail.vital_signs.heart_rate && <div className="text-slate-600 dark:text-slate-300">HR: {detail.vital_signs.heart_rate} bpm</div>}
            {detail.vital_signs.weight_kg && <div className="text-slate-600 dark:text-slate-300">Weight: {detail.vital_signs.weight_kg} kg</div>}
            {detail.vital_signs.body_temp_c && <div className="text-slate-600 dark:text-slate-300">Temp: {detail.vital_signs.body_temp_c}°C</div>}
            {detail.vital_signs.oxygen_saturation && <div className="text-slate-600 dark:text-slate-300">SpO2: {detail.vital_signs.oxygen_saturation}%</div>}
            {detail.vital_signs.height_cm && <div className="text-slate-600 dark:text-slate-300">Height: {detail.vital_signs.height_cm} cm</div>}
          </div>
        </div>
      )}

      {/* Prescriptions */}
      {detail.prescriptions?.length > 0 && (
        <div>
          <span className="text-xs font-semibold text-slate-400 uppercase">{isSq ? 'Recetat' : 'Prescriptions'}</span>
          <div className="mt-1 space-y-1">
            {detail.prescriptions.flatMap(p => p.items).map((item, i) => (
              <div key={i} className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
                <Pill className="h-3 w-3 text-amber-500" />
                {item.medication_name} {item.dosage} — {item.frequency} × {item.duration_days} {isSq ? 'ditë' : 'days'}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Follow-up */}
      {detail.follow_up_instructions && (
        <div>
          <span className="text-xs font-semibold text-slate-400 uppercase">{isSq ? 'Udhëzimi' : 'Follow-up'}</span>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{detail.follow_up_instructions}</p>
        </div>
      )}
    </div>
  );
}

// ─── Expanded Event Detail (for non-visit events) ──────────────────────────────
function ExpandedEventDetail({ event, isSq }: { event: TimelineEvent; isSq: boolean }) {
  const meta = event.meta || {};
  return (
    <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-100 dark:border-slate-800 p-4">
      <dl className="grid grid-cols-2 gap-2 text-xs">
        {Object.entries(meta).map(([key, value]) => {
          if (value === null || value === undefined) return null;
          const display = typeof value === 'object' ? JSON.stringify(value) : String(value);
          return (
            <div key={key}>
              <dt className="font-semibold text-slate-400 uppercase">{key.replace(/_/g, ' ')}</dt>
              <dd className="text-slate-700 dark:text-slate-300">{display}</dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

// ─── Compare Modal ───────────────────────────────────────────────────────────────
function CompareModal({ data, onClose, isSq, fmtDate }: { data: any; onClose: () => void; isSq: boolean; fmtDate: (v: string) => string }) {
  const comparison = data.comparison || {};
  const visit1 = data.visit1 || {};
  const visit2 = data.visit2 || {};

  const vitals = comparison.vitals || {};
  const diagnoses = comparison.diagnoses || {};
  const medications = comparison.medications || {};

  const renderChange = (val: any) => {
    if (val?.change === undefined || val?.change === null) return null;
    const change = val.change;
    if (change === 0) return <Equal className="h-3 w-3 text-slate-400" />;
    if (change > 0) return <span className="flex items-center gap-0.5 text-red-500"><TrendingUp className="h-3 w-3" />+{change}</span>;
    return <span className="flex items-center gap-0.5 text-green-500"><TrendingDown className="h-3 w-3" />{change}</span>;
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl max-w-3xl w-full max-h-[85vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ArrowLeftRight className="h-4 w-4 text-sky-500" />
            {isSq ? 'Krahasimi i Vizitave' : 'Visit Comparison'}
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Visit headers */}
          <div className="grid grid-cols-2 gap-4">
            <div className="text-center p-3 rounded-lg bg-sky-50 dark:bg-sky-950/30">
              <div className="text-xs font-semibold text-slate-400 uppercase">{isSq ? 'Vizita 1' : 'Visit 1'}</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">{fmtDate(visit1.date)}</div>
              <div className="text-xs text-slate-500">{visit1.doctor_name}</div>
            </div>
            <div className="text-center p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30">
              <div className="text-xs font-semibold text-slate-400 uppercase">{isSq ? 'Vizita 2' : 'Visit 2'}</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">{fmtDate(visit2.date)}</div>
              <div className="text-xs text-slate-500">{visit2.doctor_name}</div>
            </div>
          </div>

          {/* Vitals comparison */}
          {Object.keys(vitals).length > 0 && (
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase mb-2">{isSq ? 'Shenjat Vitale' : 'Vital Signs'}</h3>
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800">
                    <th className="text-left py-1.5 font-semibold text-slate-400"></th>
                    <th className="text-center py-1.5 font-semibold text-sky-600">{isSq ? 'Vizita 1' : 'Visit 1'}</th>
                    <th className="text-center py-1.5 font-semibold text-emerald-600">{isSq ? 'Vizita 2' : 'Visit 2'}</th>
                    <th className="text-center py-1.5 font-semibold text-slate-400">{isSq ? 'Ndryshimi' : 'Change'}</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(vitals).map(([key, val]: [string, any]) => (
                    <tr key={key} className="border-b border-slate-50 dark:border-slate-800/50">
                      <td className="py-1.5 text-slate-600 dark:text-slate-300 capitalize">{key.replace(/_/g, ' ')}</td>
                      <td className="py-1.5 text-center text-slate-900 dark:text-white">{val.visit1 ?? '-'}</td>
                      <td className="py-1.5 text-center text-slate-900 dark:text-white">{val.visit2 ?? '-'}</td>
                      <td className="py-1.5 text-center">{renderChange(val)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Diagnoses comparison */}
          {(diagnoses.added?.length > 0 || diagnoses.removed?.length > 0 || diagnoses.unchanged?.length > 0) && (
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase mb-2">{isSq ? 'Diagnozat' : 'Diagnoses'}</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
                {diagnoses.added?.length > 0 && (
                  <div className="p-2 rounded-lg bg-green-50 dark:bg-green-950/30">
                    <span className="font-semibold text-green-600 flex items-center gap-1"><Plus className="h-3 w-3" /> {isSq ? 'Të shtuara' : 'Added'}</span>
                    {diagnoses.added.map((d: string, i: number) => <div key={i} className="text-slate-600 dark:text-slate-300">{d}</div>)}
                  </div>
                )}
                {diagnoses.removed?.length > 0 && (
                  <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950/30">
                    <span className="font-semibold text-red-600 flex items-center gap-1"><Minus className="h-3 w-3" /> {isSq ? 'Të hequra' : 'Removed'}</span>
                    {diagnoses.removed.map((d: string, i: number) => <div key={i} className="text-slate-600 dark:text-slate-300">{d}</div>)}
                  </div>
                )}
                {diagnoses.unchanged?.length > 0 && (
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800">
                    <span className="font-semibold text-slate-500 flex items-center gap-1"><Equal className="h-3 w-3" /> {isSq ? 'Të pandryshuara' : 'Unchanged'}</span>
                    {diagnoses.unchanged.map((d: string, i: number) => <div key={i} className="text-slate-600 dark:text-slate-300">{d}</div>)}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Medications comparison */}
          {(medications.added?.length > 0 || medications.removed?.length > 0 || medications.unchanged?.length > 0) && (
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase mb-2">{isSq ? 'Medikamentet' : 'Medications'}</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
                {medications.added?.length > 0 && (
                  <div className="p-2 rounded-lg bg-green-50 dark:bg-green-950/30">
                    <span className="font-semibold text-green-600 flex items-center gap-1"><Plus className="h-3 w-3" /> {isSq ? 'Të shtuara' : 'Added'}</span>
                    {medications.added.map((d: string, i: number) => <div key={i} className="text-slate-600 dark:text-slate-300">{d}</div>)}
                  </div>
                )}
                {medications.removed?.length > 0 && (
                  <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950/30">
                    <span className="font-semibold text-red-600 flex items-center gap-1"><Minus className="h-3 w-3" /> {isSq ? 'Të hequara' : 'Removed'}</span>
                    {medications.removed.map((d: string, i: number) => <div key={i} className="text-slate-600 dark:text-slate-300">{d}</div>)}
                  </div>
                )}
                {medications.unchanged?.length > 0 && (
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800">
                    <span className="font-semibold text-slate-500 flex items-center gap-1"><Equal className="h-3 w-3" /> {isSq ? 'Të pandryshuara' : 'Unchanged'}</span>
                    {medications.unchanged.map((d: string, i: number) => <div key={i} className="text-slate-600 dark:text-slate-300">{d}</div>)}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

// ─── Visit Detail Drawer ──────────────────────────────────────────────────────────
function VisitDetailDrawer({
  patientId, visitId, onClose, isSq, fmtDate, fmtDateTime
}: {
  patientId: string; visitId: string | null; onClose: () => void;
  isSq: boolean; fmtDate: (v: string) => string; fmtDateTime: (v: string) => string;
}) {
  const [detail, setDetail] = useState<VisitDetail | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visitId) return;
    setLoading(true);
    setDetail(null);
    apiClient.get(`/patients/${patientId}/visits/${visitId}`)
      .then(res => {
        const payload = res.data?.data ? res.data : res;
        setDetail(payload.data || payload);
      })
      .catch(err => console.error('Visit detail error:', err))
      .finally(() => setLoading(false));
  }, [patientId, visitId]);

  if (!visitId) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex justify-end bg-black/50"
        onClick={onClose}
      >
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          className="bg-white dark:bg-slate-900 w-full max-w-md h-full overflow-y-auto shadow-2xl"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="sticky top-0 bg-white dark:bg-slate-900 px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between z-10">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">{isSq ? 'Detajet e Vizitës' : 'Visit Details'}</h2>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
              <X className="h-5 w-5" />
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-8 w-8 text-sky-500 animate-spin" />
            </div>
          ) : detail ? (
            <div className="p-6 space-y-5">
              {/* Visit header */}
              <div>
                <div className="text-lg font-bold text-slate-900 dark:text-white">{fmtDateTime(detail.date)}</div>
                <div className="text-sm text-slate-500">{detail.doctor_name}</div>
                {detail.doctor_specialization && <div className="text-xs text-slate-400">{detail.doctor_specialization}</div>}
              </div>

              {/* Chief Complaint */}
              {detail.chief_complaint && (
                <Section title={isSq ? 'Ankesa Kryesore' : 'Chief Complaint'}>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{detail.chief_complaint}</p>
                </Section>
              )}

              {/* SOAP Note */}
              {detail.soap_note && (
                <Section title="SOAP">
                  <div className="space-y-2">
                    <SoapField label="S" value={detail.soap_note.subjective} color="text-blue-500" />
                    <SoapField label="O" value={detail.soap_note.objective} color="text-green-500" />
                    <SoapField label="A" value={detail.soap_note.assessment} color="text-amber-500" />
                    <SoapField label="P" value={detail.soap_note.plan} color="text-purple-500" />
                  </div>
                  {/* Clinical template linkage (read-only) */}
                  {(detail.soap_note.template_id || detail.soap_note.template_data) && (
                    <div className="pt-1">
                      <SoapTemplateSummary
                        templateId={detail.soap_note.template_id}
                        templateVersion={detail.soap_note.template_version}
                        templateData={detail.soap_note.template_data}
                      />
                    </div>
                  )}
                </Section>
              )}

              {/* Diagnoses */}
              {detail.diagnoses?.length > 0 && (
                <Section title={isSq ? 'Diagnozat' : 'Diagnoses'}>
                  <div className="space-y-1">
                    {detail.diagnoses.map((dx, i) => (
                      <div key={i} className="text-sm flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">{dx.icd10_code}</span>
                        <span className="text-slate-700 dark:text-slate-300">{dx.description}</span>
                        {dx.severity && <span className={`text-[10px] px-1.5 py-0.5 rounded ${STATUS_COLORS[dx.severity] || 'bg-slate-100'}`}>{dx.severity}</span>}
                        {dx.status && <span className={`text-[10px] px-1.5 py-0.5 rounded ${STATUS_COLORS[dx.status] || 'bg-slate-100'}`}>{dx.status}</span>}
                      </div>
                    ))}
                  </div>
                </Section>
              )}

              {/* Vital Signs */}
              {detail.vital_signs && (
                <Section title={isSq ? 'Shenjat Vitale' : 'Vital Signs'}>
                  <div className="grid grid-cols-2 gap-2">
                    {detail.vital_signs.systolic_bp && <VitalCard label="BP" value={`${detail.vital_signs.systolic_bp}/${detail.vital_signs.diastolic_bp}`} unit="mmHg" />}
                    {detail.vital_signs.heart_rate && <VitalCard label="HR" value={String(detail.vital_signs.heart_rate)} unit="bpm" />}
                    {detail.vital_signs.weight_kg && <VitalCard label={isSq ? 'Pesha' : 'Weight'} value={String(detail.vital_signs.weight_kg)} unit="kg" />}
                    {detail.vital_signs.height_cm && <VitalCard label={isSq ? 'Lartësia' : 'Height'} value={String(detail.vital_signs.height_cm)} unit="cm" />}
                    {detail.vital_signs.body_temp_c && <VitalCard label={isSq ? 'Temp' : 'Temp'} value={String(detail.vital_signs.body_temp_c)} unit="°C" />}
                    {detail.vital_signs.oxygen_saturation && <VitalCard label="SpO2" value={String(detail.vital_signs.oxygen_saturation)} unit="%" />}
                  </div>
                </Section>
              )}

              {/* Prescriptions */}
              {detail.prescriptions?.length > 0 && (
                <Section title={isSq ? 'Recetat' : 'Prescriptions'}>
                  <div className="space-y-2">
                    {detail.prescriptions.flatMap(p => p.items).map((item, i) => (
                      <div key={i} className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/30">
                        <div className="flex items-center gap-2">
                          <Pill className="h-3.5 w-3.5 text-amber-500" />
                          <span className="text-sm font-semibold text-slate-900 dark:text-white">{item.medication_name}</span>
                          <span className="text-xs text-amber-600">{item.dosage}</span>
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          {item.frequency} × {item.duration_days} {isSq ? 'ditë' : 'days'}
                        </div>
                        {item.instructions && <div className="mt-0.5 text-xs text-slate-400">{item.instructions}</div>}
                      </div>
                    ))}
                  </div>
                </Section>
              )}

              {/* Lab Results */}
              {detail.lab_results?.length > 0 && (
                <Section title={isSq ? 'Rezultatet e Laboratorit' : 'Lab Results'}>
                  <div className="space-y-1">
                    {detail.lab_results.map((lr: any, i: number) => (
                      <div key={i} className="text-sm flex items-center gap-2">
                        <FlaskConical className="h-3.5 w-3.5 text-purple-500" />
                        <span className="text-slate-700 dark:text-slate-300">{lr.test_name}: {lr.value} {lr.unit || ''}</span>
                        {lr.is_abnormal && <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400">{isSq ? 'Anormale' : 'Abnormal'}</span>}
                      </div>
                    ))}
                  </div>
                </Section>
              )}

              {/* Imaging */}
              {detail.imaging?.length > 0 && (
                <Section title={isSq ? 'Imazheria' : 'Imaging'}>
                  <div className="space-y-1">
                    {detail.imaging.map((img: any, i: number) => (
                      <div key={i} className="text-sm flex items-center gap-2">
                        <ImageIcon className="h-3.5 w-3.5 text-teal-500" />
                        <span className="text-slate-700 dark:text-slate-300">{img.modality}: {img.body_part}</span>
                      </div>
                    ))}
                  </div>
                </Section>
              )}

              {/* Documents */}
              {detail.documents?.length > 0 && (
                <Section title={isSq ? 'Dokumentet' : 'Documents'}>
                  <div className="space-y-1">
                    {detail.documents.map((doc: any, i: number) => (
                      <div key={i} className="text-sm flex items-center gap-2">
                        <File className="h-3.5 w-3.5 text-slate-400" />
                        <span className="text-slate-700 dark:text-slate-300">{doc.file_name}</span>
                      </div>
                    ))}
                  </div>
                </Section>
              )}

              {/* Follow-up */}
              {detail.follow_up_instructions && (
                <Section title={isSq ? 'Udhëzimi për Ndjekje' : 'Follow-up Instructions'}>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{detail.follow_up_instructions}</p>
                  {detail.soap_note?.follow_up_date && (
                    <p className="mt-1 text-xs text-blue-600 dark:text-blue-400">
                      {isSq ? 'Data e ndjekjes' : 'Follow-up date'}: {fmtDate(detail.soap_note.follow_up_date)}
                    </p>
                  )}
                </Section>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center py-20">
              <span className="text-sm text-slate-400">{isSq ? 'Nuk u gjetën detaje' : 'No details found'}</span>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

// ─── Small helper components ──────────────────────────────────────────────────────
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2">{title}</h3>
      {children}
    </div>
  );
}

function SoapField({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="flex gap-2">
      <span className={`text-xs font-bold ${color} w-4`}>{label}</span>
      <p className="text-sm text-slate-600 dark:text-slate-300 flex-1">{value || '-'}</p>
    </div>
  );
}

function VitalCard({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/50">
      <div className="text-[10px] font-semibold uppercase text-slate-400">{label}</div>
      <div className="text-sm font-bold text-slate-900 dark:text-white">{value} <span className="text-xs font-normal text-slate-400">{unit}</span></div>
    </div>
  );
}
