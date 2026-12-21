import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { Prisma } from '@prisma/client';
import { CreatePatientDto } from './dto/create-patient.dto.js';
import { UpdateMedicalInfoDto } from './dto/medical-info.dto.js';
import { CreateVitalSignDto } from './dto/vital-signs.dto.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';
import { assertPlanLimit } from '../../common/utils/plan-limits.js';
import { getPermissionsForRole } from '../../common/permissions/permissions.js';

@Injectable()
export class PatientService {
  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, dto: CreatePatientDto, userId: string) {
    const patientCount = await this.prisma.client.patient.count({
      where: { tenant_id: tenantId },
    });
    await assertPlanLimit(this.prisma, tenantId, 'max_patients', patientCount);

    try {
      return await this.prisma.client.patient.create({
        data: {
          tenant_id: tenantId,
          full_name: dto.full_name,
          date_of_birth: new Date(dto.date_of_birth + 'T00:00:00.000Z'),
          gender: dto.gender,
          national_id: dto.national_id,
          passport_number: dto.passport_number,
          phone: dto.phone,
          email: dto.email,
          address: dto.address,
          insurance_provider: dto.insurance_provider,
          insurance_policy_number: dto.insurance_policy_number,
          emergency_name: dto.emergency_name,
          emergency_phone: dto.emergency_phone,
          emergency_relation: dto.emergency_relation,
          created_by: userId,
          // Automatically initialize empty medical info record
          medical_info: {
            create: {
              tenant_id: tenantId,
              allergies: [],
              chronic_diseases: [],
              surgeries: [],
              vaccinations: [],
              medications: [],
            },
          },
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new BadRequestException('Pacienti me kete ID Kombetar ekziston tashme.');
      }
      throw err;
    }
  }

  async findAll(tenantId: string, search?: string, pagination?: PaginationDto, user?: any): Promise<PaginatedResponse<any>> {
    const page = pagination?.page || 1;
    const limit = pagination?.limit || 20;
    const skip = (page - 1) * limit;

    // PATIENT role can only see their own record
    const patientFilter = (user?.role === 'PATIENT' && user?.patient_id)
      ? { id: user.patient_id }
      : {};

    const where = {
      tenant_id: tenantId,
      ...patientFilter,
      ...(search
        ? {
            OR: [
              { full_name: { contains: search, mode: 'insensitive' as const } },
              { national_id: { contains: search, mode: 'insensitive' as const } },
              { phone: { contains: search } },
            ],
          }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.client.patient.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.client.patient.count({ where }),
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

  async findOne(tenantId: string, id: string, user?: any) {
    // PATIENT role can only access their own record
    if (user?.role === 'PATIENT' && user?.patient_id && user.patient_id !== id) {
      throw new NotFoundException('The requested record was not found');
    }

    // Server-side clinical scoping: a single patient record is returned to
    // owner / reception / accountant / lab staff, but ONLY the parts their
    // assigned permissions cover. Non-clinical roles never receive medical
    // history, vitals, SOAP notes or prescriptions from this endpoint.
    const granted: string[] = Array.isArray(user?.permissions)
      ? user.permissions
      : getPermissionsForRole(user?.role);
    const canReadClinical = granted.includes('clinical.read');
    const canReadAppointments = granted.includes('appointments.read');
    const canReadBilling = granted.includes('billing.read');
    const canManagePortal = granted.includes('patients.portal.manage');

    const patient = await this.prisma.client.patient.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        ...(canReadClinical
          ? {
              medical_info: true,
              vital_signs: {
                orderBy: { recorded_at: 'desc' as const },
                take: 10,
              },
              soap_notes: {
                orderBy: { created_at: 'desc' as const },
                take: 10,
                include: {
                  doctor: {
                    select: { first_name: true, last_name: true },
                  },
                },
              },
              prescriptions: {
                orderBy: { created_at: 'desc' as const },
                take: 10,
              },
            }
          : {}),
        ...(canReadAppointments
          ? {
              appointments: {
                orderBy: { scheduled_at: 'desc' as const },
                take: 10,
              },
            }
          : {}),
        ...(canReadBilling
          ? {
              invoices: {
                orderBy: { created_at: 'desc' as const },
                take: 10,
              },
            }
          : {}),
        ...(canManagePortal
          ? {
              linked_users: {
                select: { id: true, email: true, is_active: true, created_at: true },
              },
            }
          : {}),
      },
    });

    if (!patient) {
      throw new NotFoundException('The requested record was not found');
    }

    return patient;
  }

  async timeline(tenantId: string, id: string, user?: any) {
    await this.findOne(tenantId, id, user);

    const [appointments, soapNotes, prescriptions, invoices, documents] = await Promise.all([
      this.prisma.client.appointment.findMany({
        where: { tenant_id: tenantId, patient_id: id },
        orderBy: { scheduled_at: 'desc' },
        take: 20,
        select: {
          id: true,
          scheduled_at: true,
          status: true,
          reason: true,
          doctor: { select: { first_name: true, last_name: true } },
        },
      }),
      this.prisma.client.sOAPNote.findMany({
        where: { tenant_id: tenantId, patient_id: id },
        orderBy: { created_at: 'desc' },
        take: 20,
        select: {
          id: true,
          created_at: true,
          assessment: true,
          plan: true,
          doctor: { select: { first_name: true, last_name: true } },
          diagnoses: { select: { icd10_code: true, description: true, status: true } },
        },
      }),
      this.prisma.client.prescription.findMany({
        where: { tenant_id: tenantId, patient_id: id },
        orderBy: { created_at: 'desc' },
        take: 20,
        select: {
          id: true,
          created_at: true,
          is_cancelled: true,
          doctor: { select: { first_name: true, last_name: true } },
          items: { select: { medication_name: true, dosage: true, frequency: true, duration_days: true } },
        },
      }),
      this.prisma.client.invoice.findMany({
        where: { tenant_id: tenantId, patient_id: id },
        orderBy: { created_at: 'desc' },
        take: 20,
        select: {
          id: true,
          created_at: true,
          status: true,
          invoice_number: true,
          grand_total: true,
        },
      }),
      this.prisma.client.document.findMany({
        where: { tenant_id: tenantId, patient_id: id },
        orderBy: { created_at: 'desc' },
        take: 20,
        select: {
          id: true,
          created_at: true,
          file_name: true,
          category: true,
          size_bytes: true,
        },
      }),
    ]);

    const doctorName = (doctor?: { first_name: string; last_name: string } | null) =>
      doctor ? `Dr. ${doctor.first_name} ${doctor.last_name}` : undefined;

    const items = [
      ...appointments.map((appointment) => ({
        id: `appointment-${appointment.id}`,
        record_id: appointment.id,
        type: 'appointment',
        title: appointment.reason || 'Appointment',
        description: `${appointment.status}${doctorName(appointment.doctor) ? ` with ${doctorName(appointment.doctor)}` : ''}`,
        occurred_at: appointment.scheduled_at,
        href: '/dashboard/calendar',
        meta: { status: appointment.status },
      })),
      ...soapNotes.map((note) => ({
        id: `soap-${note.id}`,
        record_id: note.id,
        type: 'soap_note',
        title: note.assessment || 'Clinical note',
        description: note.diagnoses.length > 0
          ? note.diagnoses.map((diagnosis) => `${diagnosis.icd10_code} ${diagnosis.description}`).join(', ')
          : note.plan || 'SOAP note recorded',
        occurred_at: note.created_at,
        href: `/dashboard/patients/${id}/soap`,
        meta: { doctor: doctorName(note.doctor), diagnoses: note.diagnoses },
      })),
      ...prescriptions.map((prescription) => ({
        id: `prescription-${prescription.id}`,
        record_id: prescription.id,
        type: 'prescription',
        title: prescription.is_cancelled ? 'Cancelled prescription' : 'Prescription issued',
        description: prescription.items.length > 0
          ? prescription.items.map((item) => `${item.medication_name} ${item.dosage}`).join(', ')
          : 'No medication items recorded',
        occurred_at: prescription.created_at,
        href: '/dashboard/prescriptions',
        meta: { doctor: doctorName(prescription.doctor), is_cancelled: prescription.is_cancelled },
      })),
      ...invoices.map((invoice) => ({
        id: `invoice-${invoice.id}`,
        record_id: invoice.id,
        type: 'invoice',
        title: invoice.invoice_number ? `Invoice ${invoice.invoice_number}` : 'Invoice created',
        description: `${invoice.status} - ${Number(invoice.grand_total).toLocaleString('sq-AL')} ALL`,
        occurred_at: invoice.created_at,
        href: '/dashboard/billing',
        meta: { status: invoice.status, amount: invoice.grand_total },
      })),
      ...documents.map((document) => ({
        id: `document-${document.id}`,
        record_id: document.id,
        type: 'document',
        title: document.file_name,
        description: `${document.category} document uploaded`,
        occurred_at: document.created_at,
        href: `/dashboard/patients/${id}`,
        meta: { category: document.category, size_bytes: document.size_bytes },
      })),
    ];

    return items
      .sort((a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime())
      .slice(0, 50);
  }

  async update(tenantId: string, id: string, dto: Partial<CreatePatientDto>, userId: string) {
    // Check patient exists
    await this.findOne(tenantId, id);

    await this.prisma.client.patient.updateMany({
      where: { id, tenant_id: tenantId },
      data: {
        ...dto,
        date_of_birth: dto.date_of_birth ? new Date(dto.date_of_birth) : undefined,
        updated_by: userId,
      },
    });

    return this.findOne(tenantId, id);
  }

  async updateMedicalInfo(tenantId: string, patientId: string, dto: UpdateMedicalInfoDto, userId: string) {
    // Verify patient exists
    await this.findOne(tenantId, patientId);

    await this.prisma.client.medicalInfo.updateMany({
      where: { patient_id: patientId, tenant_id: tenantId },
      data: {
        ...dto,
        updated_by: userId,
      },
    });

    return this.prisma.client.medicalInfo.findFirst({
      where: { patient_id: patientId, tenant_id: tenantId },
    });
  }

  async addVitalSigns(tenantId: string, patientId: string, dto: CreateVitalSignDto, userId: string) {
    await this.findOne(tenantId, patientId);

    const vitalSign = await this.prisma.client.vitalSign.create({
      data: {
        tenant_id: tenantId,
        patient_id: patientId,
        weight_kg: dto.weight_kg,
        height_cm: dto.height_cm,
        systolic_bp: dto.systolic_bp,
        diastolic_bp: dto.diastolic_bp,
        heart_rate: dto.heart_rate,
        body_temp_c: dto.body_temp_c,
        oxygen_saturation: dto.oxygen_saturation,
        created_by: userId,
      },
    });

    const alerts = this.checkCriticalVitalSigns(dto);
    if (alerts.length > 0) {
      for (const alert of alerts) {
        await this.prisma.client.notification.create({
          data: {
            tenant_id: tenantId,
            type: 'VITAL_SIGNS_ALERT',
            title: alert.title,
            message: alert.message,
            user_id: userId,
            is_read: false,
            metadata: { patient_id: patientId, severity: alert.severity },
          },
        });
      }
    }

    return { ...vitalSign, alerts };
  }

  private checkCriticalVitalSigns(dto: CreateVitalSignDto): Array<{ title: string; message: string; severity: string }> {
    const alerts: Array<{ title: string; message: string; severity: string }> = [];
    if (dto.systolic_bp !== undefined) {
      if (dto.systolic_bp >= 180) {
        alerts.push({ title: 'Tension Kritik', message: 'Sistolik: ' + dto.systolic_bp + ' mmHg', severity: 'CRITICAL' });
      } else if (dto.systolic_bp >= 140) {
        alerts.push({ title: 'Tension i Larte', message: 'Sistolik: ' + dto.systolic_bp + ' mmHg', severity: 'WARNING' });
      } else if (dto.systolic_bp < 90) {
        alerts.push({ title: 'Tension i Ulet', message: 'Sistolik: ' + dto.systolic_bp + ' mmHg', severity: 'WARNING' });
      }
    }
    if (dto.heart_rate !== undefined) {
      if (dto.heart_rate > 120 || dto.heart_rate < 50) {
        alerts.push({ title: 'Puls Anormal', message: 'Pulsi: ' + dto.heart_rate + ' /min', severity: 'WARNING' });
      }
    }
    if (dto.body_temp_c !== undefined) {
      if (dto.body_temp_c >= 39) {
        alerts.push({ title: 'Temperature e Larte', message: 'Temp: ' + dto.body_temp_c + ' C', severity: 'CRITICAL' });
      } else if (dto.body_temp_c >= 38) {
        alerts.push({ title: 'Ethe', message: 'Temp: ' + dto.body_temp_c + ' C', severity: 'WARNING' });
      } else if (dto.body_temp_c < 35) {
        alerts.push({ title: 'Hipotermi', message: 'Temp: ' + dto.body_temp_c + ' C', severity: 'CRITICAL' });
      }
    }
    if (dto.oxygen_saturation !== undefined) {
      if (dto.oxygen_saturation < 90) {
        alerts.push({ title: 'SpO2 Kritik', message: 'SpO2: ' + dto.oxygen_saturation + '%', severity: 'CRITICAL' });
      } else if (dto.oxygen_saturation < 95) {
        alerts.push({ title: 'SpO2 i Ulet', message: 'SpO2: ' + dto.oxygen_saturation + '%', severity: 'WARNING' });
      }
    }
    return alerts;
  }

  async getVisits(tenantId: string, patientId: string, user?: any) {
    // PATIENT role can only access their own visits
    if (user?.role === 'PATIENT' && user?.patient_id && user.patient_id !== patientId) {
      throw new NotFoundException('The requested record was not found');
    }

    const appointments = await this.prisma.client.appointment.findMany({
      where: {
        tenant_id: tenantId,
        patient_id: patientId,
        status: 'COMPLETED',
      },
      orderBy: { scheduled_at: 'desc' },
      take: 5,
      select: {
        id: true,
        scheduled_at: true,
        reason: true,
        doctor: {
          select: { first_name: true, last_name: true },
        },
      },
    });

    return appointments.map((apt) => ({
      id: apt.id,
      date: apt.scheduled_at,
      doctor_name: apt.doctor ? `Dr. ${apt.doctor.first_name} ${apt.doctor.last_name}` : 'N/A',
      type: apt.reason || 'Konsultë',
    }));
  }

  async searchByPhone(tenantId: string, phone: string) {
    return this.prisma.client.patient.findMany({
      where: {
        tenant_id: tenantId,
        OR: [
          { phone: { contains: phone } },
          { emergency_phone: { contains: phone } },
        ],
      },
      include: {
        medical_info: true,
        vital_signs: { orderBy: { created_at: 'desc' }, take: 1 },
      },
      take: 10,
    });
  }
}
