import { BadRequestException, ConflictException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreatePrescriptionDto } from './dto/create-prescription.dto.js';
import { UpdatePrescriptionDto } from './dto/update-prescription.dto.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';
import { SIGNATURE_PROVIDER, SignatureProvider } from './providers/signature.provider.js';
import { NotificationService } from '../notification/notification.service.js';
import { PrescriptionSafetyService } from './prescription-safety.service.js';
import { EmailService } from '../email/email.service.js';

@Injectable()
export class PrescriptionService {
  private readonly logger = new Logger(PrescriptionService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(SIGNATURE_PROVIDER)
    private readonly signatureProvider: SignatureProvider,
    private readonly notifications: NotificationService,
    private readonly email: EmailService,
    private readonly safetyService: PrescriptionSafetyService,
  ) {}

  async createPrescription(tenantId: string, doctorId: string, dto: CreatePrescriptionDto) {
    await this.ensurePatientBelongsToTenant(tenantId, dto.patient_id);
    if (dto.soap_note_id) {
      await this.ensureSoapBelongsToPatient(tenantId, dto.soap_note_id, dto.patient_id);
    }

    // Catalog integration: items may reference a tenant medication-catalog entry.
    // Verify every referenced medication belongs to this tenant (404 otherwise).
    await this.ensureMedicationsBelongToTenant(tenantId, dto.items);

    // PATIENT SAFETY: Check drug interactions and allergies before prescribing
    const safetyCheck = await this.safetyService.checkPrescriptionSafety(
      tenantId,
      dto.patient_id,
      dto.items,
    );

    if (!safetyCheck.safe) {
      throw new BadRequestException({
        message: 'Receta nuk mund të krijohej për arsye sigurie të pacientit',
        safety_alerts: safetyCheck.blocking_alerts,
        all_alerts: safetyCheck.alerts,
      });
    }

    const timestamp = new Date();
    
    // Format medications list for hashing
    const medsString = dto.items
      .map(item => `${item.medication_name}_${item.dosage}_${item.frequency}_${item.duration_days}d`)
      .join('|');

    const signature = await this.signatureProvider.sign({
      tenantId,
      doctorId,
      patientId: dto.patient_id,
      payload: medsString,
      signedAt: timestamp,
    });

    const prescription = await this.prisma.client.prescription.create({
      data: {
        tenant_id: tenantId,
        patient_id: dto.patient_id,
        soap_note_id: dto.soap_note_id || null,
        doctor_id: doctorId,
        digital_signature: signature.signature,
        signed_at: timestamp,
        is_cancelled: false,
        items: {
          create: dto.items.map(item => ({
            // Composite tenant FK: the item's tenant_id must equal its parent
            // prescription's tenant_id (DB-enforced since migration
            // 20261221600000_composite_tenant_fks).
            tenant_id: tenantId,
            medication_name: item.medication_name,
            medication_id: item.medication_id || null,
            active_ingredient: item.active_ingredient || null,
            dosage: item.dosage,
            frequency: item.frequency,
            duration_days: item.duration_days,
            instructions: item.instructions || null,
          })),
        },
      },
      include: {
        items: true,
        patient: {
          select: { full_name: true, date_of_birth: true, gender: true },
        },
        doctor: {
          select: { first_name: true, last_name: true },
        },
      },
    });

    // Fire notification (fire-and-forget)
    void this.notifyPrescription(tenantId, doctorId, dto.patient_id, prescription);

    return prescription;
  }

  async findTenantPrescriptions(
    tenantId: string,
    pagination?: PaginationDto,
    user?: { role: string; patient_id?: string | null },
    patientId?: string,
  ): Promise<PaginatedResponse<any>> {
    const page = pagination?.page || 1;
    const limit = pagination?.limit || 20;
    const skip = (page - 1) * limit;

    const where: any = { tenant_id: tenantId };
    if (patientId) {
      where.patient_id = patientId;
    }
    if (user?.role === 'PATIENT' && user?.patient_id) {
      where.patient_id = user.patient_id;
    }

    const [data, total] = await Promise.all([
      this.prisma.client.prescription.findMany({
        where,
        skip,
        take: limit,
        include: {
          items: true,
          patient: {
            select: { full_name: true },
          },
          doctor: {
            select: { first_name: true, last_name: true },
          },
        },
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.client.prescription.count({ where }),
    ]);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOnePrescription(tenantId: string, id: string, user?: { role: string; patient_id?: string | null }) {
    const prescription = await this.prisma.client.prescription.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        items: true,
        patient: true,
        doctor: {
          select: { first_name: true, last_name: true, email: true },
        },
      },
    });

    if (!prescription) {
      throw new NotFoundException(`Prescription with ID ${id} not found`);
    }

    if (user?.role === 'PATIENT' && user?.patient_id && prescription.patient_id !== user.patient_id) {
      throw new NotFoundException(`Prescription with ID ${id} not found`);
    }

    return prescription;
  }

  async updatePrescription(tenantId: string, id: string, dto: UpdatePrescriptionDto, userId?: string) {
    const prescription = await this.findOnePrescription(tenantId, id);

    if (prescription.is_cancelled) {
      throw new BadRequestException('Cannot update a cancelled prescription');
    }

    // SEC-07: FINALIZED prescriptions are signed medical records and are immutable.
    // Corrections must create a NEW prescription version instead of mutating the
    // signed one. This check returns a clean 409; the database trigger installed by
    // migration 20261221400000_freeze_finalized_prescriptions enforces the same rule
    // for every other write path (including raw SQL).
    if (prescription.prescription_status === 'FINALIZED') {
      throw new ConflictException(
        'A finalized prescription is a signed medical record and cannot be edited. ' +
          'Create a new prescription version to correct it.',
      );
    }

    // Build audit changes: capture diff of items
    const changes: Record<string, { old?: any; new?: any }> = {};

    const timestamp = new Date();
    let newSignature: string | undefined;
    let newItemsForSignature: any[] | null = null;

    if (dto.items) {
      // Catalog integration: verify referenced catalog medications belong to the tenant.
      await this.ensureMedicationsBelongToTenant(tenantId, dto.items);

      // Capture old items for audit
      const oldItems = prescription.items.map(item => ({
        medication_name: item.medication_name,
        medication_id: (item as any).medication_id ?? null,
        active_ingredient: item.active_ingredient,
        dosage: item.dosage,
        frequency: item.frequency,
        duration_days: item.duration_days,
        instructions: item.instructions,
      }));
      const newItems = dto.items.map(item => ({
        medication_name: item.medication_name,
        medication_id: item.medication_id || null,
        active_ingredient: item.active_ingredient || null,
        dosage: item.dosage,
        frequency: item.frequency,
        duration_days: item.duration_days,
        instructions: item.instructions || null,
      }));
      changes['items'] = { old: oldItems, new: newItems };

      // Re-compute digital signature when medication items change
      const medsString = dto.items
        .map(item => `${item.medication_name}_${item.dosage}_${item.frequency}_${item.duration_days}d`)
        .join('|');

      const signatureResult = await this.signatureProvider.sign({
        tenantId,
        doctorId: prescription.doctor_id,
        patientId: prescription.patient_id,
        payload: medsString,
        signedAt: timestamp,
      });
      newSignature = signatureResult.signature;
      newItemsForSignature = dto.items;

      await this.prisma.client.prescriptionItem.deleteMany({
        where: { prescription_id: id, prescription: { tenant_id: tenantId } },
      });
    }

    await this.prisma.client.prescription.updateMany({
      where: { id: prescription.id, tenant_id: tenantId },
      data: {
        digital_signature: newSignature || prescription.digital_signature,
        signed_at: newSignature ? timestamp : prescription.signed_at,
      },
    });

    if (newItemsForSignature) {
      await this.prisma.client.prescriptionItem.createMany({
        data: newItemsForSignature.map((item) => ({
          prescription_id: prescription.id,
          // Composite tenant FK: must equal the parent prescription's tenant_id.
          tenant_id: tenantId,
          medication_name: item.medication_name,
          medication_id: item.medication_id || null,
          active_ingredient: item.active_ingredient || null,
          dosage: item.dosage,
          frequency: item.frequency,
          duration_days: item.duration_days,
          instructions: item.instructions || null,
        })),
      });
    }

    // Create audit trail entry
    if (Object.keys(changes).length > 0) {
      await this.prisma.client.prescriptionAudit.create({
        data: {
          tenant_id: tenantId,
          prescription_id: prescription.id,
          action: 'UPDATED',
          performed_by: userId || prescription.doctor_id,
          changes,
        },
      });
    }

    return this.findOnePrescription(tenantId, prescription.id);
  }

  async finalizePrescription(tenantId: string, id: string, userId: string) {
    const prescription = await this.findOnePrescription(tenantId, id);

    if (prescription.prescription_status === 'FINALIZED') {
      throw new BadRequestException('Prescription is already finalized');
    }

    if (prescription.prescription_status === 'CANCELLED' || prescription.is_cancelled) {
      throw new BadRequestException('Cannot finalize a cancelled prescription');
    }

    await this.prisma.client.prescription.updateMany({
      where: { id: prescription.id, tenant_id: tenantId },
      data: { prescription_status: 'FINALIZED' },
    });

    // Create audit trail entry for finalization
    await this.prisma.client.prescriptionAudit.create({
      data: {
        tenant_id: tenantId,
        prescription_id: prescription.id,
        action: 'FINALIZED',
        performed_by: userId,
        changes: { prescription_status: { old: 'DRAFT', new: 'FINALIZED' } },
      },
    });

    return this.findOnePrescription(tenantId, prescription.id);
  }

  async getPrescriptionAudits(tenantId: string, prescriptionId: string) {
    await this.findOnePrescription(tenantId, prescriptionId);

    return this.prisma.client.prescriptionAudit.findMany({
      where: { prescription_id: prescriptionId, tenant_id: tenantId },
      orderBy: { performed_at: 'desc' },
    });
  }

  async deletePrescription(tenantId: string, id: string) {
    const prescription = await this.findOnePrescription(tenantId, id);

    // SEC-07: FINALIZED prescriptions are signed medical records and are immutable;
    // they can never be deleted (also enforced by the DB freeze trigger).
    if (prescription.prescription_status === 'FINALIZED') {
      throw new ConflictException(
        'A finalized prescription is a signed medical record and cannot be deleted. ' +
          'Create a new prescription version to correct it.',
      );
    }

    await this.prisma.client.$transaction([
      this.prisma.client.prescriptionItem.deleteMany({
        where: { prescription_id: id, prescription: { tenant_id: tenantId } },
      }),
      this.prisma.client.prescription.deleteMany({ where: { id, tenant_id: tenantId } }),
    ]);

    return { success: true };
  }

  async cancelPrescription(tenantId: string, id: string) {
    const prescription = await this.findOnePrescription(tenantId, id);

    // SEC-07: cancelling flips a row in the prescriptions table; the DB freeze
    // trigger rejects UPDATEs of FINALIZED rows, so surface it as a clean 409 here.
    if (prescription.prescription_status === 'FINALIZED') {
      throw new ConflictException(
        'A finalized prescription is a signed medical record and cannot be cancelled. ' +
          'Create a new prescription version to correct it.',
      );
    }

    await this.prisma.client.prescription.updateMany({
      where: { id: prescription.id, tenant_id: tenantId },
      data: { is_cancelled: true },
    });

    return this.findOnePrescription(tenantId, prescription.id);
  }

  private async ensurePatientBelongsToTenant(tenantId: string, patientId: string) {
    const patient = await this.prisma.client.patient.findFirst({
      where: { id: patientId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!patient) {
      throw new NotFoundException(`Patient with ID ${patientId} not found`);
    }
  }

  private async ensureSoapBelongsToPatient(tenantId: string, soapNoteId: string, patientId: string) {
    const note = await this.prisma.client.sOAPNote.findFirst({
      where: { id: soapNoteId, tenant_id: tenantId, patient_id: patientId },
      select: { id: true },
    });
    if (!note) {
      throw new BadRequestException('SOAP note does not belong to the selected patient');
    }
  }

  /**
   * Catalog integration (Phase 0): prescription items may optionally reference an entry
   * in the tenant medication catalog. Every referenced medication must exist within the
   * tenant — otherwise 404. (RLS would also hide other tenants' rows, but the explicit
   * check keeps error semantics consistent and avoids leaking id existence.)
   */
  private async ensureMedicationsBelongToTenant(
    tenantId: string,
    items: Array<{ medication_id?: string }>,
  ) {
    const ids = [
      ...new Set(items.map((i) => i.medication_id).filter((x): x is string => Boolean(x))),
    ];
    if (ids.length === 0) return;

    const found = await this.prisma.client.medication.findMany({
      where: { tenant_id: tenantId, id: { in: ids } },
      select: { id: true },
    });
    if (found.length !== ids.length) {
      throw new NotFoundException('One or more medications were not found in this clinic');
    }
  }

  /**
   * Fire-and-forget: notify doctor and patient about a new prescription.
   */
  private async notifyPrescription(
    tenantId: string,
    doctorId: string,
    patientId: string,
    prescription: any,
  ) {
    try {
      const patientName = prescription.patient?.full_name || 'Patient';
      await this.notifications.create(tenantId, {
        user_id: doctorId,
        type: 'PRESCRIPTION_READY',
        title: 'Prescription Created',
        message: `Prescription for ${patientName} has been created and signed.`,
        metadata: { prescription_id: prescription.id },
      });

      // Fire email to prescribing doctor
      void this.sendPrescriptionEmail(tenantId, doctorId, prescription);
    } catch (error) {
      this.logger.error('Failed to send prescription notification', error);
    }
  }

  /**
   * Fire-and-forget: send prescription confirmation email to the doctor.
   */
  private async sendPrescriptionEmail(tenantId: string, doctorId: string, prescription: any) {
    try {
      const [doctor, patient, tenant] = await Promise.all([
        this.prisma.client.user.findUnique({
          where: { id: doctorId },
          select: { email: true, first_name: true, last_name: true },
        }),
        this.prisma.client.patient.findUnique({
          where: { id: prescription.patient_id },
          select: { full_name: true },
        }),
        this.prisma.client.tenant.findUnique({
          where: { id: tenantId },
          select: { name: true },
        }),
      ]);

      const doctorName = doctor ? `Dr. ${doctor.last_name}` : 'Doktori';
      const patientName = patient?.full_name || 'Pacienti';
      const clinicName = tenant?.name || 'Klinika';

      if (doctor?.email) {
        await this.email.sendPrescriptionEmail(doctor.email, patientName, doctorName, clinicName);
      }
    } catch (error) {
      this.logger.error('Failed to send prescription email', error);
    }
  }
}
