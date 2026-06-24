'use client';

import { useTranslation } from 'react-i18next';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface TrendDataPoint {
  date: string;
  value: number;
}

interface TrendChartProps {
  title: string;
  subtitle?: string;
  data: TrendDataPoint[];
  color?: string;
  formatValue?: (value: number) => string;
  height?: number;
}

export default function TrendChart({
  title,
  subtitle,
  data,
  color = '#0ea5e9',
  formatValue,
  height = 280,
}: TrendChartProps) {
  const { t } = useTranslation();

  const defaultFormatter = (v: number) => v.toLocaleString();
  const formatter = formatValue || defaultFormatter;

  if (!data || data.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
        <div className="flex items-center justify-center py-12 text-slate-400 text-sm">
          {t('dashboard.no_trend_data', 'No trend data available')}
        </div>
      </div>
    );
  }

  // Calculate trend direction
  const firstValue = data[0]?.value ?? 0;
  const lastValue = data[data.length - 1]?.value ?? 0;
  const trendPercent = firstValue > 0 ? Math.round(((lastValue - firstValue) / firstValue) * 100) : 0;
  const isUp = lastValue >= firstValue;

  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
        </div>
        {data.length > 1 && (
          <div className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
            isUp
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-red-50 text-red-700 border border-red-200'
          }`}>
            <span>{isUp ? '↑' : '↓'}</span>
            <span>{Math.abs(trendPercent)}%</span>
          </div>
        )}
      </div>

      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={`gradient-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.2} />
                <stop offset="95%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.12)" vertical={false} />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 11, fill: '#94a3b8' }}
              tickLine={false}
              axisLine={false}
              dy={8}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#94a3b8' }}
              tickLine={false}
              axisLine={false}
              dx={-8}
              tickFormatter={(v: number) => {
                if (v >= 1000000) return `${(v / 1000000).toFixed(1)}M`;
                if (v >= 1000) return `${(v / 1000).toFixed(0)}K`;
                return v.toString();
              }}
            />
            <Tooltip
              formatter={(value: unknown) => formatter(Number(value))}
              contentStyle={{
                borderRadius: 12,
                border: '1px solid rgba(148, 163, 184, 0.3)',
                boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
                fontSize: 12,
                fontWeight: 600,
              }}
              labelStyle={{ color: '#64748b', fontWeight: 500 }}
            />
            <Area
              type="monotone"
              dataKey="value"
              stroke={color}
              strokeWidth={2.5}
              fill={`url(#gradient-${color.replace('#', '')})`}
              dot={false}
              activeDot={{ r: 5, fill: color, stroke: '#fff', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
