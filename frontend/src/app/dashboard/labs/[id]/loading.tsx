import { Loader2 } from 'lucide-react';

export default function LabOrderDetailLoading() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-xl bg-slate-100 animate-pulse" />
        <div>
          <div className="h-6 w-48 rounded bg-slate-100 animate-pulse" />
          <div className="mt-1 h-3 w-32 rounded bg-slate-100 animate-pulse" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-2xl border border-slate-200/60 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-slate-100 animate-pulse" />
              <div className="h-5 w-32 rounded bg-slate-100 animate-pulse" />
            </div>
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="flex justify-between">
                  <div className="h-4 w-24 rounded bg-slate-100 animate-pulse" />
                  <div className="h-4 w-32 rounded bg-slate-100 animate-pulse" />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/60 bg-white p-6 shadow-sm">
            <div className="h-5 w-40 rounded bg-slate-100 animate-pulse mb-4" />
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-4">
                  <div className="h-4 flex-1 rounded bg-slate-100 animate-pulse" />
                  <div className="h-4 w-20 rounded bg-slate-100 animate-pulse" />
                  <div className="h-4 w-16 rounded bg-slate-100 animate-pulse" />
                  <div className="h-4 w-24 rounded bg-slate-100 animate-pulse" />
                  <div className="h-6 w-16 rounded-full bg-slate-100 animate-pulse" />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200/60 bg-white p-6 shadow-sm">
            <div className="h-5 w-36 rounded bg-slate-100 animate-pulse mb-4" />
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-10 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/60 bg-white p-6 shadow-sm">
            <div className="h-5 w-32 rounded bg-slate-100 animate-pulse mb-4" />
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div key={i}>
                  <div className="h-3 w-20 rounded bg-slate-100 animate-pulse mb-1" />
                  <div className="h-10 rounded-xl bg-slate-100 animate-pulse" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-sky-500" />
      </div>
    </div>
  );
}
