import { Injectable, Logger, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class ConsentService {
  private readonly logger = new Logger(ConsentService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Save a captured digital signature for a patient consent form.
   */
  async sign(
    tenantId: string,
    patientId: string,
    signatureData: string,
    consentType: string,
    appointmentId?: string,
    ipAddress?: string,
  ) {
    // Validate patient exists within tenant
    const patient = await this.prisma.client.patient.findFirst({
      where: { id: patientId, tenant_id: tenantId },
    });
    if (!patient) {
      throw new NotFoundException('Pacienti nuk u gjet');
    }

    // Validate signature data (must be a non-empty base64 string)
    if (!signatureData || typeof signatureData !== 'string' || signatureData.length < 100) {
      throw new BadRequestException('Të dhënat e nënshkrimit janë të pavlefshme');
    }

    // Validate consent type
    const validTypes = ['GENERAL', 'PROCEDURE', 'DATA_PROCESSING', 'TELEMEDICINE', 'RESEARCH'];
    const finalType = (consentType || 'GENERAL').toUpperCase();
    if (!validTypes.includes(finalType)) {
      throw new BadRequestException(`Lloji i konsumit është i pavlefshëm. Lejohen: ${validTypes.join(', ')}`);
    }

    const signature = await this.prisma.client.consentSignature.create({
      data: {
        tenant_id: tenantId,
        patient_id: patientId,
        appointment_id: appointmentId || null,
        signature_data: signatureData,
        consent_type: finalType,
        ip_address: ipAddress || null,
      },
    });

    this.logger.log(
      `Consent signature saved: patient=${patientId}, type=${finalType}, appointment=${appointmentId || 'N/A'}`,
    );

    return signature;
  }

  /**
   * List all consent signatures for a patient.
   */
  async findByPatient(tenantId: string, patientId: string, user?: { role?: string; patient_id?: string | null }) {
    if (user?.role === 'PATIENT' && (!user.patient_id || user.patient_id !== patientId)) {
      throw new NotFoundException('Pacienti nuk u gjet');
    }
    // Validate patient exists within tenant
    const patient = await this.prisma.client.patient.findFirst({
      where: { id: patientId, tenant_id: tenantId },
    });
    if (!patient) {
      throw new NotFoundException('Pacienti nuk u gjet');
    }

    return this.prisma.client.consentSignature.findMany({
      where: {
        patient_id: patientId,
        tenant_id: tenantId,
      },
      orderBy: { signed_at: 'desc' },
      select: {
        id: true,
        patient_id: true,
        appointment_id: true,
        consent_type: true,
        signed_at: true,
        ip_address: true,
        created_at: true,
      },
    });
  }
}
