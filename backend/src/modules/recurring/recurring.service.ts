import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class RecurringService {
  private readonly logger = new Logger(RecurringService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, data: {
    patient_id: string;
    doctor_id: string;
    frequency: string;
    start_date: string;
    end_date?: string;
    occurrences?: number;
    reason?: string;
    duration_minutes?: number;
  }, userId?: string) {
    const intervalMap: Record<string, number> = {
      WEEKLY: 7, BIWEEKLY: 14, MONTHLY: 30, QUARTERLY: 90, YEARLY: 365,
    };
    const intervalDays = intervalMap[data.frequency] || 30;

    const recurring = await this.prisma.client.recurringAppointment.create({
      data: {
        tenant_id: tenantId,
        patient_id: data.patient_id,
        doctor_id: data.doctor_id,
        frequency: data.frequency,
        interval_days: intervalDays,
        start_date: new Date(data.start_date),
        end_date: data.end_date ? new Date(data.end_date) : null,
        occurrences: data.occurrences || 12,
        reason: data.reason,
        duration_minutes: data.duration_minutes || 30,
        created_by: userId,
      },
    });

    // Generate the first appointment immediately
    await this.generateNextAppointment(recurring.id, tenantId);
    return recurring;
  }

  async generateNextAppointment(recurringId: string, tenantId: string) {
    const recurring = await this.prisma.client.recurringAppointment.findUnique({
      where: { id: recurringId },
    });
    if (!recurring || !recurring.active) return null;

    if (recurring.end_date && new Date() > recurring.end_date) {
      await this.prisma.client.recurringAppointment.update({
        where: { id: recurringId },
        data: { active: false },
      });
      return null;
    }

    if (recurring.generated_count >= recurring.occurrences) {
      await this.prisma.client.recurringAppointment.update({
        where: { id: recurringId },
        data: { active: false },
      });
      return null;
    }

    // Calculate next appointment date
    const nextDate = new Date(recurring.start_date);
    nextDate.setDate(nextDate.getDate() + (recurring.interval_days * recurring.generated_count));

    const appointment = await this.prisma.client.appointment.create({
      data: {
        tenant_id: tenantId,
        patient_id: recurring.patient_id,
        doctor_id: recurring.doctor_id,
        scheduled_at: nextDate,
        duration_minutes: recurring.duration_minutes,
        reason: recurring.reason || 'Takim i përsëritur',
        recurring_appointment_id: recurringId,
        created_by: recurring.created_by,
      },
    });

    await this.prisma.client.recurringAppointment.update({
      where: { id: recurringId },
      data: { generated_count: { increment: 1 } },
    });

    return appointment;
  }

  async findAll(tenantId: string) {
    return this.prisma.client.recurringAppointment.findMany({
      where: { tenant_id: tenantId },
      include: { patient: true, doctor: true },
      orderBy: { created_at: 'desc' },
    });
  }

  async findOne(tenantId: string, id: string) {
    const recurring = await this.prisma.client.recurringAppointment.findUnique({
      where: { id },
      include: {
        patient: true,
        doctor: true,
        appointments: { orderBy: { scheduled_at: 'asc' } },
      },
    });
    if (!recurring || recurring.tenant_id !== tenantId) {
      throw new NotFoundException('Serializimi i takimeve nuk u gjet');
    }
    return recurring;
  }

  async deactivate(tenantId: string, id: string) {
    return this.prisma.client.recurringAppointment.update({
      where: { id },
      data: { active: false },
    });
  }

  async generateUpcoming() {
    // Cron: generate next appointment for active recurring series
    const activeSeries = await this.prisma.client.recurringAppointment.findMany({
      where: { active: true },
    });

    let generated = 0;
    for (const series of activeSeries) {
      // Check if next appointment already exists
      const nextDate = new Date(series.start_date);
      nextDate.setDate(nextDate.getDate() + (series.interval_days * series.generated_count));
      
      const daysUntilNext = (nextDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
      if (daysUntilNext <= 7) { // Generate if within 7 days
        const appointment = await this.generateNextAppointment(series.id, series.tenant_id);
        if (appointment) generated++;
      }
    }

    this.logger.log(`Generated ${generated} recurring appointments`);
    return { generated };
  }
}
