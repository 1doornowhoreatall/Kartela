import { ReportsService } from './reports.service.js';
import { ReportsAnalyticsService } from './reports-analytics.service.js';

describe('Reports metrics data quality', () => {
  it('returns real monthly/doctor data and honest appointment/retention rates', async () => {
    const client: any = {
      appointment: {
        count: jest.fn()
          .mockResolvedValueOnce(4)
          .mockResolvedValueOnce(2)
          .mockResolvedValueOnce(1),
        groupBy: jest.fn().mockResolvedValue([
          { patient_id: 'p1', _count: { _all: 2 } },
          { patient_id: 'p2', _count: { _all: 1 } },
        ]),
        aggregate: jest.fn().mockResolvedValue({ _avg: { duration_minutes: 45 } }),
      },
      invoice: {
        findMany: jest.fn()
          .mockResolvedValueOnce([{ grand_total: 1000 }])
          .mockResolvedValueOnce([
            { grand_total: 1000, status: 'PAID' },
            { grand_total: 500, status: 'ISSUED' },
          ]),
      },
      patient: {
        count: jest.fn().mockResolvedValueOnce(2).mockResolvedValueOnce(1),
      },
      invoiceItem: {
        groupBy: jest.fn().mockResolvedValue([]),
      },
      $queryRaw: jest.fn()
        .mockResolvedValueOnce([{ month: '2026-12', revenue: 1000 }])
        .mockResolvedValueOnce([{ month: '2026-12', appointments: 2n }])
        .mockResolvedValueOnce([{
          doctor_id: 'd1', first_name: 'Arta', last_name: 'Berisha',
          appointments: 2n, revenue: 1000,
        }]),
    };

    const result = await new ReportsService({ client } as any).getEnhancedClinicMetrics('t1', '30d');

    expect(result.no_show_rate).toBe(33); // 1 no-show / 3 resolved appointments
    expect(result.patient_retention_rate).toBe(50); // 1 returning / 2 with visits
    expect(result.avg_appointment_duration).toBe(45);
    expect(result.revenue_by_month.at(-1)).toEqual({
      month: '2026-12', revenue: 1000, appointments: 2,
    });
    expect(result.doctor_performance).toEqual([
      { name: 'Arta Berisha', appointments: 2, revenue: 1000 },
    ]);
    expect(result.outstanding_revenue).toBe(500);
  });

  it('joins appointment counts by month, not by array position', async () => {
    const client: any = {
      $queryRaw: jest.fn()
        .mockResolvedValueOnce([
          { month: '2026-10', revenue: 100n, appointments: 0n },
          { month: '2026-11', revenue: 200n, appointments: 0n },
          { month: '2026-12', revenue: 300n, appointments: 0n },
        ])
        .mockResolvedValueOnce([
          { month: '2026-12', appointments: 9n },
          { month: '2026-10', appointments: 3n },
        ]),
    };

    const result = await new ReportsAnalyticsService({ client } as any).getRevenueForecast('t1', 2);

    expect(result.historical.map((p) => p.appointments)).toEqual([3, 0, 9]);
    expect(result.forecast).toHaveLength(2);
  });

  it('does not forecast from fewer than three observations', async () => {
    const client: any = {
      $queryRaw: jest.fn()
        .mockResolvedValueOnce([{ month: '2026-12', revenue: 100n, appointments: 0n }])
        .mockResolvedValueOnce([]),
    };
    const result = await new ReportsAnalyticsService({ client } as any).getRevenueForecast('t1', 6);
    expect(result.forecast).toEqual([]);
    expect(result.trend).toBe('STABLE');
    expect(result.growth_rate).toBe(0);
  });

  it('calculates retention over patients with visits and flags small samples', async () => {
    const client: any = {
      patient: { count: jest.fn().mockResolvedValueOnce(5).mockResolvedValueOnce(1) },
      $queryRaw: jest.fn()
        .mockResolvedValueOnce([{ count: 2n }]) // returning patients
        .mockResolvedValueOnce([{ count: 4n }]) // patients with visits
        .mockResolvedValueOnce([{ total: 1000n }]) // revenue
        .mockResolvedValueOnce([{ avg: 2 }]) // visits
        .mockResolvedValueOnce([]), // at-risk patients
    };

    const result = await new ReportsAnalyticsService({ client } as any).getRetentionMetrics('t1');

    expect(result.patients_with_visits).toBe(4);
    expect(result.retention_rate).toBe(50);
    expect(result.churn_rate).toBe(50);
    expect(result.has_enough_data).toBe(true);
  });

  it('suppresses churn as a meaningful metric for a tiny sample', async () => {
    const client: any = {
      patient: { count: jest.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(0) },
      $queryRaw: jest.fn()
        .mockResolvedValueOnce([{ count: 1n }])
        .mockResolvedValueOnce([{ count: 1n }])
        .mockResolvedValueOnce([{ total: 100n }])
        .mockResolvedValueOnce([{ avg: 1 }])
        .mockResolvedValueOnce([]),
    };

    const result = await new ReportsAnalyticsService({ client } as any).getRetentionMetrics('t1');

    expect(result.retention_rate).toBe(100);
    expect(result.churn_rate).toBe(0);
    expect(result.has_enough_data).toBe(false);
  });
});
