import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class IntakeService {
  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, data: {
    patient_id: string;
    appointment_id?: string;
    form_data: Record<string, any>;
  }, userId?: string) {
    return this.prisma.client.patientIntakeForm.create({
      data: {
        tenant_id: tenantId,
        patient_id: data.patient_id,
        appointment_id: data.appointment_id,
        form_data: data.form_data,
        status: 'PENDING',
        created_by: userId,
      },
    });
  }

  async submit(tenantId: string, id: string, formData: Record<string, any>) {
    const form = await this.prisma.client.patientIntakeForm.findUnique({ where: { id } });
    if (!form || form.tenant_id !== tenantId) {
      throw new NotFoundException('Formulari nuk u gjet');
    }
    return this.prisma.client.patientIntakeForm.update({
      where: { id },
      data: {
        form_data: formData,
        status: 'COMPLETED',
        completed_at: new Date(),
      },
    });
  }

  async review(tenantId: string, id: string, reviewerId: string) {
    return this.prisma.client.patientIntakeForm.update({
      where: { id },
      data: {
        status: 'REVIEWED',
        reviewed_by: reviewerId,
      },
    });
  }

  async findByPatient(tenantId: string, patientId: string) {
    return this.prisma.client.patientIntakeForm.findMany({
      where: { tenant_id: tenantId, patient_id: patientId },
      orderBy: { created_at: 'desc' },
    });
  }

  async findByAppointment(tenantId: string, appointmentId: string) {
    return this.prisma.client.patientIntakeForm.findFirst({
      where: { tenant_id: tenantId, appointment_id: appointmentId },
    });
  }

  async findAll(tenantId: string, status?: string) {
    return this.prisma.client.patientIntakeForm.findMany({
      where: { tenant_id: tenantId, ...(status && { status }) },
      include: { patient: { select: { id: true, full_name: true } } },
      orderBy: { created_at: 'desc' },
      take: 50,
    });
  }
}
