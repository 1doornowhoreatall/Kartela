import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

interface StatItem {
 label: string;
 value: number;
 color: string;
}

export default function StatsChart({ stats }: { stats: StatItem[] }) {
 return (
 <div className="h-96">
 <ResponsiveContainer>
 <BarChart
 data={stats}
 layout="vertical"
 margin={{ bottom: 20 }}
 barGap={20}
 >
 <XAxis type="number" tickFormatter={(v) => v.toLocaleString()} />
 <YAxis type="category" dataKey="label" tick={{ fontSize: 14 }} />
 <Tooltip formatter={(value: any) => value.toLocaleString()} />
 <Bar dataKey="value" name="Value" barSize={30}>
 {stats.map((s, i) => (
 <Cell key={i} fill={s.color} />
 ))}
 </Bar>
 </BarChart>
 </ResponsiveContainer>
 </div>
 );
}
