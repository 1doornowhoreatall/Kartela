import { Injectable, UnauthorizedException, NotFoundException, ConflictException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AdminLoginDto } from './dto/admin-login.dto.js';
import { CreateTenantDto, UpdateTenantDto } from './dto/tenant-admin.dto.js';
import { UpdateUserAdminDto } from './dto/update-user-admin.dto.js';
import { CreateUserAdminDto } from './dto/create-user-admin.dto.js';
import { CreatePlanDto, UpdatePlanDto } from './dto/plan-admin.dto.js';
import { SubscriptionStatus, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  private async writeAuditLog(
    tenantId: string,
    adminId: string | null,
    action: string,
    targetTable: string | null,
    targetId: string | null,
    oldValue: Record<string, unknown> | null,
    newValue: Record<string, unknown> | null,
    ipAddress: string | null,
    userAgent: string | null,
  ) {
    if (!tenantId) return;
    try {
      await this.prisma.runWithoutRls((tx) =>
        tx.auditLog.create({
          data: {
            tenant_id: tenantId,
            user_id: adminId,
            action,
            target_table: targetTable,
            target_id: targetId,
            old_value: oldValue as any ?? undefined,
            new_value: newValue as any ?? undefined,
            ip_address: ipAddress,
            user_agent: userAgent,
          },
        }),
      );
    } catch (err) {
      this.logger.error('Failed to write admin audit log', err);
    }
  }

  async login(dto: AdminLoginDto, ip?: string, userAgent?: string) {
    const admin = await this.prisma.runWithoutRls((tx) => tx.platformAdmin.findUnique({
      where: { email: dto.email },
    }));

    if (!admin || !admin.is_active) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Use fields from the admin object (already fetched)
    const row = { failed_login_attempts: admin.failed_login_attempts, lockout_until: admin.lockout_until };
    if (row?.lockout_until && row.lockout_until > new Date()) {
      const remainingMinutes = Math.ceil((row.lockout_until.getTime() - Date.now()) / 60000);
      throw new UnauthorizedException(
        `Account locked. Try again in ${remainingMinutes} minute${remainingMinutes > 1 ? 's' : ''}.`
      );
    }

    const isMatch = await bcrypt.compare(dto.password, admin.password_hash);
    if (!isMatch) {
      const newAttempts = (row?.failed_login_attempts ?? 0) + 1;
      const lockoutUntil = newAttempts >= 5
        ? new Date(Date.now() + 15 * 60 * 1000)
        : null;

      // platform_admins is not in the RLS ENABLE list, but route the
      // lockout-counter writes through runWithoutRls for consistency with
      // the adjacent platform-admin reads and future-proofing.
      await this.prisma.runWithoutRls((tx) => tx.$executeRaw`
        UPDATE platform_admins
        SET failed_login_attempts = ${newAttempts},
            lockout_until = ${lockoutUntil},
            updated_at = NOW()
        WHERE id = ${admin.id}
      `);

      if (lockoutUntil) {
        throw new UnauthorizedException('Account locked due to too many failed attempts. Try again in 15 minutes.');
      }
      throw new UnauthorizedException('Invalid credentials');
    }

    // Successful login - reset failed attempts
    await this.prisma.runWithoutRls((tx) => tx.$executeRaw`
      UPDATE platform_admins
      SET failed_login_attempts = 0,
          lockout_until = NULL,
          updated_at = NOW()
      WHERE id = ${admin.id}
    `);

    const payload = {
      sub: admin.id,
      email: admin.email,
      is_platform_admin: true,
    };

    return {
      access_token: this.jwtService.sign(payload),
      admin: {
        id: admin.id,
        email: admin.email,
        first_name: admin.first_name,
        last_name: admin.last_name,
      },
    };
  }

  async getDashboardStats() {
    const [tenantCount, userCount, patientCount, activeSubscriptionCount, planDistribution, recentActivity, systemHealth] = await Promise.all([
      this.prisma.runWithoutRls((tx) => tx.tenant.count()),
      this.prisma.runWithoutRls((tx) => tx.user.count()),
      this.prisma.runWithoutRls((tx) => tx.patient.count()),
      this.prisma.runWithoutRls((tx) => tx.subscription.count({ where: { status: 'ACTIVE' } })),
      this.prisma.runWithoutRls((tx) =>
        tx.subscription.groupBy({
          by: ['plan_id'],
          _count: { id: true },
        }),
      ),
      this.prisma.runWithoutRls((tx) =>
        tx.auditLog.findMany({
          orderBy: { created_at: 'desc' },
          take: 5,
          include: {
            tenant: { select: { name: true } },
            user: { select: { first_name: true, last_name: true } },
          },
        }),
      ),
      Promise.all([
        this.prisma.$queryRaw`SELECT 1 as ok`.then(() => 'healthy').catch(() => 'degraded'),
        this.prisma.$queryRaw`SELECT 1 as ok`.then(() => 'healthy').catch(() => 'degraded'),
      ]).then(([db]) => ({
        api: 'healthy',
        database: db,
      })),
    ]);

    const plans = await this.prisma.plan.findMany();
    const planDistributionMap = planDistribution.map((pd) => {
      const plan = plans.find((p) => p.id === pd.plan_id);
      return { plan_name: plan?.name || 'Unknown', count: pd._count.id };
    });

    // Only report checks we actually perform. The previous list also hardcoded
    // "Backend: healthy" and "Health Check: healthy" without checking anything,
    // which made the overview claim "All Systems Operational" when only the DB
    // probe had run. API being reachable is implied by this response; the only
    // active probe is the database query.
    const healthItems = [
      { name: 'API', icon: 'api', status: systemHealth.api === 'healthy' ? 'healthy' : 'degraded' },
      { name: 'Database', icon: 'database', status: systemHealth.database === 'healthy' ? 'healthy' : 'degraded' },
    ];

    const allHealthy = healthItems.every((h) => h.status === 'healthy');

    return {
      tenants: tenantCount,
      users: userCount,
      patients: patientCount,
      activeSubscriptions: activeSubscriptionCount,
      planDistribution: planDistributionMap,
      recentActivity: recentActivity.map((log) => ({
        action: log.action,
        tenant_name: (log as any).tenant?.name || null,
        user_name: (log as any).user ? `${(log as any).user.first_name} ${(log as any).user.last_name}` : null,
        created_at: log.created_at,
      })),
      systemHealth: {
        overall: allHealthy ? 'operational' : 'degraded',
        items: healthItems,
      },
    };
  }

  async findAllTenants() {
    // Platform-admin operation: cross-tenant by design (bypasses tenant RLS).
    return this.prisma.runWithoutRls((tx) =>
      tx.tenant.findMany({
        orderBy: { created_at: 'desc' },
        include: {
          _count: {
            select: { users: true, patients: true },
          },
        },
      }),
    );
  }

  async createTenant(dto: CreateTenantDto, adminId: string | null, ip?: string | null, userAgent?: string | null) {
    // Platform-admin operation: cross-tenant by design (bypasses tenant RLS).
    const existing = await this.prisma.runWithoutRls((tx) =>
      tx.tenant.findFirst({
        where: { OR: [{ email: dto.email }, { name: dto.name }] },
      }),
    );
    if (existing) {
      throw new ConflictException('Tenant with this email or name already exists');
    }

    const tenant = await this.prisma.runWithoutRls((tx) =>
      tx.tenant.create({
        data: {
          name: dto.name,
          email: dto.email,
          fiscal_code: dto.fiscal_code ?? null,
          phone: dto.phone ?? null,
          address: dto.address ?? null,
        },
      }),
    );

    await this.writeAuditLog(
      tenant.id, adminId, 'ADMIN_CREATE_TENANT',
      'tenants', tenant.id, null, { name: tenant.name, email: tenant.email },
      ip ?? null, userAgent ?? null,
    );

    return tenant;
  }

  async updateTenant(id: string, dto: UpdateTenantDto, adminId: string | null, ip?: string | null, userAgent?: string | null) {
    // Platform-admin operation: cross-tenant by design (bypasses tenant RLS).
    const tenant = await this.prisma.runWithoutRls((tx) => tx.tenant.findUnique({ where: { id } }));
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    const oldValues = {
      name: tenant.name,
      email: tenant.email,
      is_active: tenant.is_active,
      subscription_plan: tenant.subscription_plan,
    };

    const data: Record<string, unknown> = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.email !== undefined) data.email = dto.email;
    if (dto.phone !== undefined) data.phone = dto.phone;
    if (dto.address !== undefined) data.address = dto.address;
    if (dto.fiscal_code !== undefined) data.fiscal_code = dto.fiscal_code;
    if (dto.subscription_plan !== undefined) data.subscription_plan = dto.subscription_plan;
    if (dto.is_active !== undefined) data.is_active = dto.is_active;

    const updated = await this.prisma.runWithoutRls((tx) =>
      tx.tenant.update({
        where: { id },
        data,
      }),
    );

    await this.writeAuditLog(
      id, adminId, 'ADMIN_UPDATE_TENANT',
      'tenants', id, oldValues, data,
      ip ?? null, userAgent ?? null,
    );

    return updated;
  }

  async findAllUsers(query?: string) {
    const where = query
      ? {
          OR: [
            { email: { contains: query, mode: 'insensitive' as const } },
            { first_name: { contains: query, mode: 'insensitive' as const } },
            { last_name: { contains: query, mode: 'insensitive' as const } },
          ],
        }
      : {};

    return this.prisma.runWithoutRls((tx) =>
      tx.user.findMany({
        where,
        orderBy: { created_at: 'desc' },
        select: {
          id: true,
          email: true,
          first_name: true,
          last_name: true,
          role: true,
          is_active: true,
          tenant_id: true,
          created_at: true,
        },
        take: 100,
      }),
    );
  }

  async createUser(dto: CreateUserAdminDto, adminId: string | null, ip?: string | null, userAgent?: string | null) {
    // Platform-admin operation: cross-tenant by design (bypasses tenant RLS).
    const tenant = await this.prisma.runWithoutRls((tx) => tx.tenant.findUnique({ where: { id: dto.tenant_id } }));
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    const existingUser = await this.prisma.runWithoutRls((tx) =>
      tx.user.findUnique({ where: { email: dto.email } }),
    );
    if (existingUser) {
      throw new ConflictException('Email address is already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const user = await this.prisma.runWithoutRls((tx) =>
      tx.user.create({
        data: {
          tenant_id: dto.tenant_id,
          email: dto.email,
          password_hash: passwordHash,
          first_name: dto.first_name,
          last_name: dto.last_name,
          phone: dto.phone ?? null,
          role: dto.role as UserRole,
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
          tenant_id: true,
          created_at: true,
        },
      }),
    );

    await this.writeAuditLog(
      dto.tenant_id, adminId, 'ADMIN_CREATE_USER',
      'users', user.id, null, { email: user.email, role: user.role, tenant_id: dto.tenant_id },
      ip ?? null, userAgent ?? null,
    );

    return user;
  }

  async updateUser(id: string, dto: UpdateUserAdminDto, adminId: string | null, ip?: string | null, userAgent?: string | null) {
    const existingUser = await this.prisma.runWithoutRls(async (tx) => {
      const user = await tx.user.findUnique({ where: { id } });
      if (!user) {
        throw new NotFoundException('User not found');
      }
      return user;
    });

    const oldValues = {
      first_name: existingUser.first_name,
      last_name: existingUser.last_name,
      role: existingUser.role,
      is_active: existingUser.is_active,
      tenant_id: existingUser.tenant_id,
    };

    const data: Record<string, unknown> = {};
    if (dto.tenant_id !== undefined) data.tenant_id = dto.tenant_id;
    if (dto.first_name !== undefined) data.first_name = dto.first_name;
    if (dto.last_name !== undefined) data.last_name = dto.last_name;
    if (dto.phone !== undefined) data.phone = dto.phone;
    if (dto.role !== undefined) data.role = dto.role;
    if (dto.is_active !== undefined) data.is_active = dto.is_active;
    if (dto.password) {
      data.password_hash = await bcrypt.hash(dto.password, 12);
    }

    const user = await this.prisma.runWithoutRls((tx) =>
      tx.user.update({
        where: { id },
        data,
        select: {
          id: true,
          email: true,
          first_name: true,
          last_name: true,
          phone: true,
          role: true,
          is_active: true,
          tenant_id: true,
        },
      }),
    );

    await this.writeAuditLog(
      existingUser.tenant_id, adminId, 'ADMIN_UPDATE_USER',
      'users', id, oldValues, { ...data, password_hash: data.password_hash ? '[REDACTED]' : undefined },
      ip ?? null, userAgent ?? null,
    );

    return user;
  }

  async findAllSubscriptions() {
    return this.prisma.runWithoutRls((tx) =>
      tx.subscription.findMany({
        orderBy: { created_at: 'desc' },
        include: {
          tenant: { select: { id: true, name: true, email: true } },
          plan: { select: { id: true, name: true } },
        },
        take: 200,
      }),
    );
  }

  async updateSubscription(id: string, status: SubscriptionStatus, adminId: string | null, ip?: string | null, userAgent?: string | null) {
    const subscription = await this.prisma.runWithoutRls((tx) =>
      tx.subscription.findUnique({
        where: { id },
        select: { id: true, status: true, tenant_id: true },
      }),
    );

    if (!subscription) {
      throw new NotFoundException('Subscription not found');
    }

    const updated = await this.prisma.runWithoutRls((tx) =>
      tx.subscription.update({
        where: { id },
        data: { status },
      }),
    );

    await this.writeAuditLog(
      subscription.tenant_id, adminId, 'ADMIN_UPDATE_SUBSCRIPTION',
      'subscriptions', id,
      { status: subscription.status },
      { status },
      ip ?? null, userAgent ?? null,
    );

    return updated;
  }

  async findAllAuditLogs() {
    return this.prisma.runWithoutRls((tx) =>
      tx.auditLog.findMany({
        orderBy: { created_at: 'desc' },
        take: 500,
        include: {
          tenant: { select: { id: true, name: true } },
          user: { select: { id: true, email: true, first_name: true, last_name: true } },
        },
      }),
    );
  }

  async findAllPlans() {
    return this.prisma.plan.findMany({
      orderBy: { sort_order: 'asc' },
    });
  }

  async createPlan(dto: CreatePlanDto, adminId: string | null, ip?: string | null, userAgent?: string | null) {
    const existing = await this.prisma.plan.findUnique({ where: { name: dto.name } });
    if (existing) {
      throw new ConflictException('Plan with this name already exists');
    }

    const plan = await this.prisma.plan.create({
      data: {
        name: dto.name,
        display_name_sq: dto.display_name_sq,
        display_name_en: dto.display_name_en,
        price_monthly: dto.price_monthly ?? 0,
        price_yearly: dto.price_yearly ?? 0,
        max_users: dto.max_users ?? 1,
        max_patients: dto.max_patients ?? 100,
        max_storage_mb: dto.max_storage_mb ?? 500,
        features: dto.features ?? {},
        is_active: dto.is_active ?? true,
        sort_order: dto.sort_order ?? 0,
      },
    });

    await this.writeAuditLog(
      '', adminId, 'ADMIN_CREATE_PLAN',
      'plans', plan.id, null, { name: plan.name },
      ip ?? null, userAgent ?? null,
    );

    return plan;
  }

  async updatePlan(id: string, dto: UpdatePlanDto, adminId: string | null, ip?: string | null, userAgent?: string | null) {
    const plan = await this.prisma.plan.findUnique({ where: { id } });
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    const oldValues = { name: plan.name, is_active: plan.is_active, price_monthly: plan.price_monthly };

    const updated = await this.prisma.plan.update({
      where: { id },
      data: dto as any,
    });

    await this.writeAuditLog(
      '', adminId, 'ADMIN_UPDATE_PLAN',
      'plans', id, oldValues, dto as any,
      ip ?? null, userAgent ?? null,
    );

    return updated;
  }

  async deletePlan(id: string, adminId: string | null, ip?: string | null, userAgent?: string | null) {
    const plan = await this.prisma.plan.findUnique({ where: { id } });
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    const updated = await this.prisma.plan.update({
      where: { id },
      data: { is_active: false },
    });

    await this.writeAuditLog(
      '', adminId, 'ADMIN_DEACTIVATE_PLAN',
      'plans', id, { is_active: true }, { is_active: false },
      ip ?? null, userAgent ?? null,
    );

    return updated;
  }
}
