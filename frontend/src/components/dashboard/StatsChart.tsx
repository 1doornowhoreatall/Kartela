import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

interface StatItem {
  label: string;
  value: number;
  color: string;
}

export default function StatsChart({ stats }: { stats: StatItem[] }) {
  const maxValue = Math.max(...stats.map((stat) => stat.value), 1);
  const normalizedStats = stats.map((stat) => ({
    ...stat,
    value: Number(stat.value) || 0,
    percent: Math.max(8, Math.round(((Number(stat.value) || 0) / maxValue) * 100)),
  }));

  return (
    <div className="grid h-full grid-cols-1 gap-6 lg:grid-cols-[1fr_280px]">
      <div className="min-h-[280px] rounded-2xl border border-slate-200/70 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/50">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={normalizedStats} layout="vertical" margin={{ top: 8, right: 18, bottom: 8, left: 8 }} barGap={18}>
            <XAxis type="number" hide domain={[0, maxValue]} />
            <YAxis type="category" dataKey="label" width={132} tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} />
            <Tooltip
              cursor={{ fill: 'rgba(14, 165, 233, 0.08)' }}
              formatter={(value: unknown) => Number(value).toLocaleString()}
              contentStyle={{
                borderRadius: 16,
                border: '1px solid rgba(148, 163, 184, 0.35)',
                boxShadow: '0 18px 45px rgba(15, 23, 42, 0.16)',
              }}
            />
            <Bar dataKey="value" name="Value" barSize={18} radius={[999, 999, 999, 999]}>
              {normalizedStats.map((stat) => (
                <Cell key={stat.label} fill={stat.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="space-y-3">
        {normalizedStats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between gap-3">
              <p className="truncate text-xs font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">{stat.label}</p>
              <p className="text-sm font-black text-slate-950 dark:text-white">{stat.value.toLocaleString()}</p>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div className="h-full rounded-full" style={{ width: `${stat.percent}%`, backgroundColor: stat.color }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
