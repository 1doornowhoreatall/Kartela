'use client';

import { Download, ChevronDown, ChevronUp, Clock } from 'lucide-react';

interface PatientTimelineProps {
  soapHistory: any[];
  loading: boolean;
  expandedSoap: string | null;
  setExpandedSoap: (id: string | null) => void;
}

const formatDate = (d?: string) => {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('sq-AL', { year: 'numeric', month: 'short', day: 'numeric' });
};

const getVisitTypeBadge = (type?: string) => {
  const t = type?.toLowerCase() || '';
  if (t.includes('first') || t.includes('parë') || t === 'initial') {
    return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">Vizitë e parë</span>;
  }
  if (t.includes('emerg') || t.includes('urg')) {
    return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">Urgjencë</span>;
  }
  if (t.includes('follow') || t.includes('kontroll')) {
    return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">Kontrollë</span>;
  }
  return <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">Vizitë</span>;
};

export default function PatientTimeline({ soapHistory, loading, expandedSoap, setExpandedSoap }: PatientTimelineProps) {
  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <Clock className="w-6 h-6 animate-spin text-sky-500" />
      </div>
    );
  }

  if (soapHistory.length === 0) {
    return (
      <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-8">
        Nuk ka shënime SOAP të ruajtura.
      </p>
    );
  }

  return (
    <div className="p-6">
      <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
        <Clock className="w-5 h-5 text-sky-500" />
        Historiku i Vizitave
      </h2>
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">{soapHistory.length} vizita gjithsej</p>
      <div className="space-y-3">
        {soapHistory.map((note: any) => (
          <div key={note.id} className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
            <button
              onClick={() => setExpandedSoap(expandedSoap === note.id ? null : note.id)}
              className="w-full flex items-center justify-between p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            >
              <div className="flex items-center gap-3 text-sm">
                <span className="text-slate-500 dark:text-slate-400">{formatDate(note.created_at)}</span>
                {getVisitTypeBadge(note.visit_type)}
                <span className="font-medium text-slate-900 dark:text-white truncate max-w-xs">
                  {note.subjective?.substring(0, 40) || 'Shënim SOAP'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {note.doctor_name && (
                  <span className="text-xs text-slate-400">{note.doctor_name}</span>
                )}
                {expandedSoap === note.id ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
              </div>
            </button>
            {expandedSoap === note.id && (
              <div className="px-4 pb-4 space-y-3 border-t border-slate-100 dark:border-slate-800">
                {note.subjective && (
                  <div><span className="text-xs font-bold text-sky-600 uppercase">Subjektive:</span><p className="text-sm text-slate-700 dark:text-slate-300 mt-1">{note.subjective}</p></div>
                )}
                {note.objective && (
                  <div><span className="text-xs font-bold text-teal-600 uppercase">Objektive:</span><p className="text-sm text-slate-700 dark:text-slate-300 mt-1">{note.objective}</p></div>
                )}
                {note.assessment && (
                  <div><span className="text-xs font-bold text-violet-600 uppercase">Vlerësim:</span><p className="text-sm text-slate-700 dark:text-slate-300 mt-1">{note.assessment}</p></div>
                )}
                {note.plan && (
                  <div><span className="text-xs font-bold text-amber-600 uppercase">Plan:</span><p className="text-sm text-slate-700 dark:text-slate-300 mt-1">{note.plan}</p></div>
                )}
                <a
                  href={`/api/v1/emr/soap/${note.id}/pdf`}
                  target="_blank"
                  className="inline-flex items-center gap-1 text-xs text-sky-600 hover:underline"
                >
                  <Download className="w-3 h-3" /> Shkarko PDF
                </a>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
