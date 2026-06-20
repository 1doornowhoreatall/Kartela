import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateImagingOrderDto } from './dto/create-imaging-order.dto.js';
import { UpdateImagingOrderDto } from './dto/update-imaging-order.dto.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';

@Injectable()
export class ImagingService {
  constructor(private readonly prisma: PrismaService) {}

  async createOrder(tenantId: string, userId: string, dto: CreateImagingOrderDto) {
    await this.ensurePatientBelongsToTenant(tenantId, dto.patient_id);

    return this.prisma.client.imagingOrder.create({
      data: {
        tenant_id: tenantId,
        patient_id: dto.patient_id,
        ordered_by_id: userId,
        modality: dto.modality,
        body_part: dto.body_part,
        status: 'ORDERED',
        notes: dto.notes ?? null,
        created_by: userId,
      },
      include: {
        patient: {
          select: { id: true, full_name: true },
        },
        ordered_by: {
          select: { id: true, first_name: true, last_name: true },
        },
      },
    });
  }

  async findAllOrders(
    tenantId: string,
    pagination?: PaginationDto,
    patientId?: string,
    modality?: string,
    status?: string,
    user?: { role: string; patient_id?: string | null },
  ): Promise<PaginatedResponse<any>> {
    const page = pagination?.page || 1;
    const limit = pagination?.limit || 20;
    const skip = (page - 1) * limit;

    const whereClause: any = {
      tenant_id: tenantId,
    };

    if (patientId) {
      whereClause.patient_id = patientId;
    }

    // Patients can only see their own imaging orders
    if (user?.role === 'PATIENT' && user?.patient_id) {
      whereClause.patient_id = user.patient_id;
    }

    if (modality) {
      whereClause.modality = modality;
    }

    if (status) {
      whereClause.status = status;
    }

    const [data, total] = await Promise.all([
      this.prisma.client.imagingOrder.findMany({
        where: whereClause,
        skip,
        take: limit,
        include: {
          patient: {
            select: { id: true, full_name: true, date_of_birth: true },
          },
          ordered_by: {
            select: { id: true, first_name: true, last_name: true },
          },
        },
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.client.imagingOrder.count({ where: whereClause }),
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

  async findOrder(tenantId: string, orderId: string, user?: { role: string; patient_id?: string | null }) {
    const order = await this.prisma.client.imagingOrder.findFirst({
      where: { id: orderId, tenant_id: tenantId },
      include: {
        patient: {
          select: { id: true, full_name: true, date_of_birth: true, gender: true, national_id: true },
        },
        ordered_by: {
          select: { id: true, first_name: true, last_name: true, email: true },
        },
      },
    });

    if (!order) {
      throw new NotFoundException(`Imaging Order with ID ${orderId} not found`);
    }

    if (user?.role === 'PATIENT' && user?.patient_id && order.patient_id !== user.patient_id) {
      throw new NotFoundException(`Imaging Order with ID ${orderId} not found`);
    }

    return order;
  }

  async updateOrder(tenantId: string, orderId: string, dto: UpdateImagingOrderDto, updatedById: string) {
    await this.findOrder(tenantId, orderId);

    return this.prisma.client.imagingOrder.update({
      where: { id: orderId },
      data: {
        status: dto.status,
        pacs_study_uid: dto.pacs_study_uid,
        pacs_url: dto.pacs_url,
        notes: dto.notes,
        updated_by: updatedById,
      },
      include: {
        patient: {
          select: { id: true, full_name: true },
        },
        ordered_by: {
          select: { id: true, first_name: true, last_name: true },
        },
      },
    });
  }

  async completeOrder(tenantId: string, orderId: string, pacsStudyUid: string, pacsUrl: string, updatedById: string) {
    const order = await this.findOrder(tenantId, orderId);

    if (order.status === 'COMPLETED') {
      throw new BadRequestException('Imaging order is already completed');
    }

    if (order.status === 'CANCELLED') {
      throw new BadRequestException('Cannot complete a cancelled imaging order');
    }

    return this.prisma.client.imagingOrder.update({
      where: { id: orderId },
      data: {
        status: 'COMPLETED',
        pacs_study_uid: pacsStudyUid,
        pacs_url: pacsUrl,
        updated_by: updatedById,
      },
      include: {
        patient: {
          select: { id: true, full_name: true },
        },
        ordered_by: {
          select: { id: true, first_name: true, last_name: true },
        },
      },
    });
  }

  async cancelOrder(tenantId: string, orderId: string, updatedById: string) {
    const order = await this.findOrder(tenantId, orderId);

    if (order.status === 'COMPLETED') {
      throw new BadRequestException('Cannot cancel a completed imaging order');
    }

    if (order.status === 'CANCELLED') {
      throw new BadRequestException('Imaging order is already cancelled');
    }

    return this.prisma.client.imagingOrder.update({
      where: { id: orderId },
      data: {
        status: 'CANCELLED',
        updated_by: updatedById,
      },
      include: {
        patient: {
          select: { id: true, full_name: true },
        },
        ordered_by: {
          select: { id: true, first_name: true, last_name: true },
        },
      },
    });
  }

  async deleteOrder(tenantId: string, orderId: string) {
    const order = await this.findOrder(tenantId, orderId);

    if (order.status !== 'ORDERED') {
      throw new BadRequestException('Only orders with ORDERED status can be deleted');
    }

    await this.prisma.client.imagingOrder.delete({
      where: { id: orderId },
    });

    return { success: true };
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
}
