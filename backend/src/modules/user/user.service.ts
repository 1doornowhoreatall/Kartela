import { Injectable, NotFoundException, ConflictException, ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';
import * as bcrypt from 'bcrypt';
import { assertCanAssignRole, assertCanChangeRole } from '../../common/utils/role-policy.js';
import { assertPlanLimit } from '../../common/utils/plan-limits.js';

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, actorRole: UserRole, dto: CreateUserDto) {
    assertCanAssignRole(actorRole, dto.role);

    const userCount = await this.prisma.client.user.count({
      where: { tenant_id: tenantId },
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

  async findAll(tenantId: string, pagination?: PaginationDto): Promise<PaginatedResponse<any>> {
    const page = pagination?.page || 1;
    const limit = pagination?.limit || 20;
    const skip = (page - 1) * limit;

    const where = { tenant_id: tenantId };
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

  async findOne(tenantId: string, id: string) {
    const user = await this.prisma.client.user.findFirst({
      where: { id, tenant_id: tenantId },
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

  async remove(tenantId: string, id: string) {
    await this.findOne(tenantId, id);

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
