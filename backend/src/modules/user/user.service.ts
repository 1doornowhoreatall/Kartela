import { Injectable, NotFoundException, ConflictException, ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { CreatePatientAccountDto } from './dto/create-patient-account.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';
import * as bcrypt from 'bcrypt';
import { assertCanAssignRole, assertCanChangeRole, assertCanManageUser } from '../../common/utils/role-policy.js';
import { assertPlanLimit } from '../../common/utils/plan-limits.js';

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, actorRole: UserRole, dto: CreateUserDto) {
    assertCanAssignRole(actorRole, dto.role);

    // Staff seat limits count staff only; portal PATIENT logins linked to
    // existing patient records are not staff seats.
    const userCount = await this.prisma.client.user.count({
      where: { tenant_id: tenantId, role: { not: UserRole.PATIENT } },
    });
    await assertPlanLimit(this.prisma, tenantId, 'max_users', userCount);

    const existingUser = await this.prisma.client.user.findUnique({
      where: { email: dto.email },
    });
    if (existingUser) {
      throw new ConflictException('Email address is already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    return this.prisma.client.user.create({
      data: {
        tenant_id: tenantId,
        email: dto.email,
        username: dto.username?.toLowerCase() || null,
        password_hash: passwordHash,
        first_name: dto.first_name,
        last_name: dto.last_name,
        phone: dto.phone ?? null,
        role: dto.role,
        is_active: true,
      },
      select: {
        id: true,
        email: true,
        first_name: true,
        last_name: true,
        phone: true,
        role: true,
        is_active: true,
        created_at: true,
      },
    });
  }

  /**
   * Create a PATIENT portal login linked to an existing patient record.
   * This is the ONLY path that may create a PATIENT user. It enforces:
   *  - the patient belongs to the actor's clinic;
   *  - the email is globally unused (login identifier);
   *  - the patient does not already have a portal account.
   */
  async createPatientAccount(tenantId: string, actorUserId: string, dto: CreatePatientAccountDto) {
    const patient = await this.prisma.client.patient.findFirst({
      where: { id: dto.patient_id, tenant_id: tenantId },
      select: { id: true, full_name: true, phone: true },
    });
    if (!patient) {
      throw new NotFoundException('Patient not found in this clinic');
    }

    const existingEmail = await this.prisma.client.user.findUnique({
      where: { email: dto.email },
      select: { id: true },
    });
    if (existingEmail) {
      throw new ConflictException('Email address is already registered');
    }

    const existingLink = await this.prisma.client.user.findFirst({
      where: { tenant_id: tenantId, patient_id: patient.id },
      select: { id: true, email: true },
    });
    if (existingLink) {
      throw new ConflictException(`This patient already has a portal account (${existingLink.email}).`);
    }

    const nameParts = patient.full_name.trim().split(/\s+/).filter(Boolean);
    const first_name = dto.first_name?.trim() || nameParts[0] || 'Patient';
    const last_name =
      dto.last_name?.trim() || nameParts.slice(1).join(' ') || nameParts[0] || '';
    const passwordHash = await bcrypt.hash(dto.password, 12);

    return this.prisma.client.user.create({
      data: {
        tenant_id: tenantId,
        email: dto.email,
        password_hash: passwordHash,
        first_name,
        last_name,
        phone: dto.phone ?? patient.phone ?? null,
        role: UserRole.PATIENT,
        patient_id: patient.id,
        is_active: true,
      },
      select: {
        id: true,
        email: true,
        first_name: true,
        last_name: true,
        phone: true,
        role: true,
        is_active: true,
        patient_id: true,
        created_at: true,
      },
    });
  }

  async findAll(
    tenantId: string,
    pagination?: PaginationDto,
    includePatients = true,
  ): Promise<PaginatedResponse<any>> {
    const page = pagination?.page || 1;
    const limit = pagination?.limit || 20;
    const skip = (page - 1) * limit;

    const where = includePatients
      ? { tenant_id: tenantId }
      : { tenant_id: tenantId, role: { not: UserRole.PATIENT } };
    const select = {
      id: true,
      email: true,
      first_name: true,
      last_name: true,
      phone: true,
      role: true,
      is_active: true,
      created_at: true,
    };

    const [data, total] = await Promise.all([
      this.prisma.client.user.findMany({
        where,
        skip,
        take: limit,
        select,
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.client.user.count({ where }),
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

  async findOne(tenantId: string, id: string, includePatients = true) {
    const user = await this.prisma.client.user.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...(includePatients ? {} : { role: { not: UserRole.PATIENT } }),
      },
      select: {
        id: true,
        email: true,
        first_name: true,
        last_name: true,
        phone: true,
        role: true,
        is_active: true,
        created_at: true,
      },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    return user;
  }

  async update(tenantId: string, actorRole: UserRole, actorUserId: string, id: string, dto: UpdateUserDto) {
    const targetUser = await this.prisma.client.user.findFirst({
      where: { id, tenant_id: tenantId },
      select: {
        id: true,
        role: true,
        email: true,
        first_name: true,
        last_name: true,
        phone: true,
        is_active: true,
        created_at: true,
      },
    });

    if (!targetUser) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    if (id === actorUserId && dto.role && dto.role !== actorRole) {
      throw new ForbiddenException('You cannot change your own role.');
    }
    if (id === actorUserId && dto.is_active === false) {
      throw new ForbiddenException('You cannot deactivate your own account.');
    }

    // Applies to every mutation (name, phone, password, is_active), not only
    // role changes: an owner must never be able to reset a super-admin or
    // deactivate a peer owner.
    assertCanManageUser(actorRole, targetUser.role);
    assertCanChangeRole(actorRole, targetUser.role, dto.role);

    let passwordHash: string | undefined;
    if (dto.password) {
      passwordHash = await bcrypt.hash(dto.password, 12);
    }

    await this.prisma.client.user.updateMany({
      where: { id, tenant_id: tenantId },
      data: {
        first_name: dto.first_name,
        last_name: dto.last_name,
        phone: dto.phone,
        username: dto.username?.toLowerCase(),
        role: dto.role,
        is_active: dto.is_active,
        password_hash: passwordHash,
      },
    });

    return this.findOne(tenantId, id);
  }

  async remove(tenantId: string, id: string, actorRole: UserRole, actorUserId: string) {
    const target = await this.findOne(tenantId, id);
    if (id === actorUserId) {
      throw new ForbiddenException('You cannot deactivate your own account.');
    }
    if (target.role === UserRole.PATIENT) {
      throw new ForbiddenException('Patient portal accounts are managed from the patient record, not the staff list.');
    }
    assertCanManageUser(actorRole, target.role as UserRole);

    // Deactivate user instead of deleting to keep references
    await this.prisma.client.user.updateMany({
      where: { id, tenant_id: tenantId },
      data: { is_active: false },
    });

    return this.prisma.client.user.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true, is_active: true },
    });
  }
}
