'use client';

import { 
 LineChart, 
 Line, 
 XAxis, 
 YAxis, 
 CartesianGrid, 
 Tooltip, 
 ResponsiveContainer, 
 Legend 
} from 'recharts';

interface VitalsTrendData {
 date: string;
 systolic: number;
 diastolic: number;
 heart_rate: number;
 body_temp_c: number;
}

interface VitalsTrendChartProps {
 data: VitalsTrendData[];
}

export function VitalsTrendChart({ data }: VitalsTrendChartProps) {
 return (
 <div className="h-80 w-full">
 <ResponsiveContainer width="100%" height="100%">
 <LineChart data={data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
 <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 " />
 <XAxis dataKey="date" className="text-xs" />
 <YAxis className="text-xs" />
 <Tooltip 
 contentStyle={{ borderRadius: '0.75rem', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
 />
 <Legend />
 <Line 
 type="monotone" 
 dataKey="systolic" 
 name="Systolic BP" 
 stroke="#ef4444" 
 strokeWidth={2} 
 dot={{ r: 4 }} 
 />
 <Line 
 type="monotone" 
 dataKey="diastolic" 
 name="Diastolic BP" 
 stroke="#f59e0b" 
 strokeWidth={2} 
 dot={{ r: 4 }} 
 />
 <Line 
 type="monotone" 
 dataKey="heart_rate" 
 name="Heart Rate" 
 stroke="#8b5cf6" 
 strokeWidth={2} 
 dot={{ r: 4 }} 
 />
 </LineChart>
 </ResponsiveContainer>
 </div>
 );
}
