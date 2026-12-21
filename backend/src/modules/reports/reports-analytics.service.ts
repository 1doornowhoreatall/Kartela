import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

export interface RevenueDataPoint {
  month: string;
  revenue: number;
  appointments: number;
}

export interface RetentionMetrics {
  total_patients: number;
  new_patients: number;
  returning_patients: number;
  patients_with_visits: number;
  retention_rate: number;
  churn_rate: number;
  avg_lifetime_value: number;
  avg_visits_per_patient: number;
  has_enough_data: boolean;
  risk_scores: PatientRiskScore[];
}

interface PatientRiskScore {
  patient_id: string;
  full_name: string;
  last_visit: Date | null;
  total_visits: number;
  total_spent: number;
  days_since_last: number;
  risk: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}

@Injectable()
export class ReportsAnalyticsService {
  private readonly logger = new Logger(ReportsAnalyticsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getRevenueForecast(tenantId: string, months: number = 6): Promise<{
    historical: RevenueDataPoint[];
    forecast: RevenueDataPoint[];
    trend: 'GROWING' | 'STABLE' | 'DECLINING';
    growth_rate: number;
  }> {
    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);

    const monthlyRevenue = await this.prisma.client.$queryRaw<
      Array<{ month: string; revenue: bigint; appointments: bigint }>
    >`
      SELECT 
        TO_CHAR(i.created_at, 'YYYY-MM') as month,
        COALESCE(SUM(i.grand_total), 0) as revenue,
        0::bigint as appointments
      FROM invoices i
      WHERE i.tenant_id = ${tenantId}
        AND i.status IN ('PAID', 'ISSUED')
        AND i.created_at >= ${twelveMonthsAgo}
      GROUP BY TO_CHAR(i.created_at, 'YYYY-MM')
      ORDER BY month
    `;

    const appointmentCounts = await this.prisma.client.$queryRaw<
      Array<{ month: string; appointments: bigint }>
    >`
      SELECT 
        TO_CHAR(a.scheduled_at, 'YYYY-MM') as month,
        COUNT(*) as appointments
      FROM appointments a
      WHERE a.tenant_id = ${tenantId}
        AND a.status = 'COMPLETED'
        AND a.scheduled_at >= ${twelveMonthsAgo}
      GROUP BY TO_CHAR(a.scheduled_at, 'YYYY-MM')
      ORDER BY month
    `;

    const appointmentsByMonth = new Map(
      appointmentCounts.map((r) => [r.month, Number(r.appointments || 0)]),
    );
    const historical: RevenueDataPoint[] = monthlyRevenue.map((r) => ({
      month: r.month,
      revenue: Number(r.revenue),
      appointments: appointmentsByMonth.get(r.month) || 0,
    }));

    const n = historical.length;
    // A trend/forecast needs at least three observations. Two points are not
    // enough to present a credible forecast to clinic operators.
    if (n < 3) {
      return { historical, forecast: [], trend: 'STABLE', growth_rate: 0 };
    }

    const xMean = (n - 1) / 2;
    const yMean = historical.reduce((s, d) => s + d.revenue, 0) / n;
    let num = 0, den = 0;
    for (let i = 0; i < n; i++) {
      num += (i - xMean) * (historical[i].revenue - yMean);
      den += (i - xMean) ** 2;
    }
    const slope = num / den;
    const intercept = yMean - slope * xMean;

    const forecast: RevenueDataPoint[] = [];
    const lastMonth = historical.length > 0 ? historical[historical.length - 1].month : new Date().toISOString().slice(0, 7);
    for (let i = 1; i <= months; i++) {
      const date = new Date(lastMonth + '-01');
      date.setMonth(date.getMonth() + i);
      const predicted = Math.max(0, slope * (n - 1 + i) + intercept);
      forecast.push({
        month: date.toISOString().slice(0, 7),
        revenue: Math.round(predicted * 100) / 100,
        appointments: 0,
      });
    }

    const firstRevenue = historical[0].revenue;
    const growthRate = firstRevenue > 0
      ? (historical[n - 1].revenue - firstRevenue) / firstRevenue
      : 0;
    const trend = growthRate > 0.05 ? 'GROWING' : growthRate < -0.05 ? 'DECLINING' : 'STABLE';

    return { historical, forecast, trend, growth_rate: Math.round(growthRate * 1000) / 10 };
  }

  async getRetentionMetrics(tenantId: string): Promise<RetentionMetrics> {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);
    const ninetyDaysAgo = new Date(now.getTime() - 90 * 86400000);

    const totalPatients = await this.prisma.client.patient.count({
      where: { tenant_id: tenantId },
    });

    const newPatients = await this.prisma.client.patient.count({
      where: { tenant_id: tenantId, created_at: { gte: thirtyDaysAgo } },
    });

    const returningPatients = await this.prisma.client.$queryRaw<Array<{ count: bigint }>>`
      SELECT COUNT(DISTINCT a.patient_id) as count
      FROM appointments a
      WHERE a.tenant_id = ${tenantId}
        AND a.status = 'COMPLETED'
        AND a.patient_id IN (
          SELECT a2.patient_id
          FROM appointments a2
          WHERE a2.tenant_id = ${tenantId} AND a2.status = 'COMPLETED'
          GROUP BY a2.patient_id
          HAVING COUNT(*) >= 2
        )
    `;

    const returningCount = Number(returningPatients[0]?.count || 0);
    const patientsWithVisits = await this.prisma.client.$queryRaw<Array<{ count: bigint }>>`
      SELECT COUNT(DISTINCT a.patient_id) as count
      FROM appointments a
      WHERE a.tenant_id = ${tenantId} AND a.status = 'COMPLETED'
    `;
    const patientsWithVisitsCount = Number(patientsWithVisits[0]?.count || 0);
    const retentionRate = patientsWithVisitsCount > 0
      ? (returningCount / patientsWithVisitsCount) * 100
      : 0;
    const hasEnoughData = patientsWithVisitsCount >= 3;
    const churnRate = hasEnoughData ? 100 - retentionRate : 0;

    const revenueResult = await this.prisma.client.$queryRaw<Array<{ total: bigint }>>`
      SELECT COALESCE(SUM(i.grand_total), 0) as total
      FROM invoices i
      WHERE i.tenant_id = ${tenantId} AND i.status = 'PAID'
    `;
    const totalRevenue = Number(revenueResult[0]?.total || 0);
    const avgLTV = totalPatients > 0 ? totalRevenue / totalPatients : 0;

    const visitResult = await this.prisma.client.$queryRaw<Array<{ avg: number }>>`
      SELECT COALESCE(AVG(visits), 0) as avg
      FROM (
        SELECT COUNT(*) as visits
        FROM appointments
        WHERE tenant_id = ${tenantId} AND status = 'COMPLETED'
        GROUP BY patient_id
      ) sub
    `;
    const avgVisits = visitResult[0]?.avg || 0;

    const atRiskPatients = await this.prisma.client.$queryRaw<
      Array<{
        patient_id: string; full_name: string; last_visit: Date | null;
        total_visits: bigint; total_spent: bigint; days_since_last: number;
      }>
    >`
      SELECT 
        p.id as patient_id,
        p.full_name,
        MAX(a.scheduled_at) as last_visit,
        COUNT(a.id) as total_visits,
        COALESCE(SUM(i.grand_total), 0) as total_spent,
        COALESCE(EXTRACT(DAY FROM NOW() - MAX(a.scheduled_at))::int, 999) as days_since_last
      FROM patients p
      LEFT JOIN appointments a ON a.patient_id = p.id AND a.status = 'COMPLETED' AND a.tenant_id = ${tenantId}
      LEFT JOIN invoices i ON i.patient_id = p.id AND i.status = 'PAID' AND i.tenant_id = ${tenantId}
      WHERE p.tenant_id = ${tenantId}
      GROUP BY p.id, p.full_name
      HAVING MAX(a.scheduled_at) IS NOT NULL AND MAX(a.scheduled_at) < ${ninetyDaysAgo}
      ORDER BY days_since_last DESC
      LIMIT 50
    `;

    const riskScores: PatientRiskScore[] = atRiskPatients.map(p => ({
      patient_id: p.patient_id,
      full_name: p.full_name,
      last_visit: p.last_visit,
      total_visits: Number(p.total_visits),
      total_spent: Number(p.total_spent),
      days_since_last: p.days_since_last || 999,
      risk: p.days_since_last > 180 ? 'CRITICAL' : p.days_since_last > 120 ? 'HIGH' : p.days_since_last > 90 ? 'MEDIUM' : 'LOW',
    }));

    return {
      total_patients: totalPatients,
      new_patients: newPatients,
      returning_patients: returningCount,
      patients_with_visits: patientsWithVisitsCount,
      retention_rate: Math.round(retentionRate * 10) / 10,
      churn_rate: Math.round(churnRate * 10) / 10,
      avg_lifetime_value: Math.round(avgLTV * 100) / 100,
      avg_visits_per_patient: Math.round(avgVisits * 10) / 10,
      has_enough_data: hasEnoughData,
      risk_scores: riskScores,
    };
  }
}
