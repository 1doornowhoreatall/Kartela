import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from 'recharts';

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
      <div className="min-h-[280px] rounded-2xl border border-slate-200/70 bg-gradient-to-br from-slate-50 to-white p-4 dark:border-slate-800 dark:from-slate-950 dark:to-slate-900">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={normalizedStats} layout="vertical" margin={{ top: 8, right: 24, bottom: 8, left: 8 }} barGap={18}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.15)" horizontal={false} />
            <XAxis type="number" hide domain={[0, maxValue]} />
            <YAxis
              type="category"
              dataKey="label"
              width={140}
              tick={{ fontSize: 12, fill: '#64748b', fontWeight: 600 }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              cursor={{ fill: 'rgba(14, 165, 233, 0.06)' }}
              formatter={(value: unknown) => Number(value).toLocaleString()}
              contentStyle={{
                borderRadius: 16,
                border: '1px solid rgba(148, 163, 184, 0.35)',
                boxShadow: '0 18px 45px rgba(15, 23, 42, 0.16)',
                fontSize: 13,
                fontWeight: 600,
              }}
            />
            <Bar dataKey="value" name="Value" barSize={20} radius={[0, 12, 12, 0]}>
              {normalizedStats.map((stat, index) => (
                <Cell key={stat.label} fill={stat.color} fillOpacity={0.85 + (index * 0.05)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="space-y-3">
        {normalizedStats.map((stat, index) => (
          <div
            key={stat.label}
            className="group rounded-2xl border border-slate-200/70 bg-white p-4 shadow-sm transition-all hover:shadow-md hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-slate-700"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex h-2 w-2 rounded-full"
                  style={{ backgroundColor: stat.color }}
                />
                <p className="truncate text-xs font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
                  {stat.label}
                </p>
              </div>
              <p className="text-sm font-black text-slate-950 dark:text-white tabular-nums">
                {stat.value.toLocaleString()}
              </p>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full transition-all duration-700 ease-out"
                style={{
                  width: `${stat.percent}%`,
                  backgroundColor: stat.color,
                  opacity: 0.85,
                }}
              />
            </div>
            <p className="mt-1.5 text-[10px] text-slate-400 font-medium">
              {stat.percent}% of max
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
