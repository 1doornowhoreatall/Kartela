import { Injectable, UnauthorizedException, NotFoundException, ConflictException, BadRequestException, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AdminLoginDto } from './dto/admin-login.dto.js';
import { CreateTenantDto, UpdateTenantDto } from './dto/tenant-admin.dto.js';
import { UpdateUserAdminDto } from './dto/update-user-admin.dto.js';
import { CreateUserAdminDto } from './dto/create-user-admin.dto.js';
import { CreatePlanDto, UpdatePlanDto } from './dto/plan-admin.dto.js';
import { AdminAuditQueryDto } from './dto/admin-audit-query.dto.js';
import { SubscriptionPlan, SubscriptionStatus, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  private async writeAuditLog(
    tenantId: string | null,
    adminId: string | null,
    action: string,
    targetTable: string | null,
    targetId: string | null,
    oldValue: Record<string, unknown> | null,
    newValue: Record<string, unknown> | null,
    ipAddress: string | null,
    userAgent: string | null,
  ) {
    try {
      await this.prisma.runWithoutRls((tx) =>
        tx.auditLog.create({
          data: {
            tenant_id: tenantId || null,
            // Platform admins are NOT users; putting their id in user_id broke
            // the users FK and made every admin audit insert fail silently.
            user_id: null,
            platform_admin_id: adminId ?? null,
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

    await this.writeAuditLog(
      null, admin.id, 'ADMIN_LOGIN', 'platform_admins', admin.id, null,
      { email: admin.email }, ip ?? null, userAgent ?? null,
    );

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

  async refreshSession(admin: {
    id: string;
    email: string;
    first_name: string;
    last_name: string;
  }) {
    const access_token = this.jwtService.sign({
      sub: admin.id,
      email: admin.email,
      is_platform_admin: true,
    });

    return {
      access_token,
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
      // Count clinics with an active subscription (a clinic may have more than
      // one subscription row over time; counting rows overstated the number).
      this.prisma.runWithoutRls(async (tx) => {
        const rows = await tx.subscription.findMany({
          where: { status: 'ACTIVE' },
          select: { tenant_id: true },
          distinct: ['tenant_id'],
        });
        return rows.length;
      }),
      this.prisma.runWithoutRls((tx) =>
        tx.subscription.groupBy({
          by: ['plan_id'],
          where: { status: 'ACTIVE' },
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
            platformAdmin: { select: { first_name: true, last_name: true } },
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
        user_name: (log as any).user
          ? `${(log as any).user.first_name} ${(log as any).user.last_name}`
          : (log as any).platformAdmin
            ? `Platform admin: ${(log as any).platformAdmin.first_name} ${(log as any).platformAdmin.last_name}`
            : null,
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
        where: {
          OR: [
            { email: dto.email },
            { name: dto.name },
            ...(dto.fiscal_code ? [{ fiscal_code: dto.fiscal_code }] : []),
          ],
        },
      }),
    );
    if (existing) {
      throw new ConflictException('Tenant with this email or name already exists');
    }

    // A platform-admin-created clinic must be usable immediately:
    //  * email_verified=true — otherwise its owner can never sign in (no SMTP
    //    verification flow exists for admin-created clinics);
    //  * subscription_plan=FREE + an ACTIVE FREE subscription — the old code
    //    left the column on its PRO default with no subscription row, silently
    //    granting paid features for free and making the Subscriptions page
    //    disagree with the clinic row.
    const tenant = await this.prisma.runWithoutRls(async (tx) => {
      const created = await tx.tenant.create({
        data: {
          name: dto.name,
          email: dto.email,
          fiscal_code: dto.fiscal_code ?? null,
          phone: dto.phone ?? null,
          address: dto.address ?? null,
          subscription_plan: SubscriptionPlan.FREE,
          email_verified: true,
          email_verified_at: new Date(),
        },
      });

      const freePlan = await tx.plan.findUnique({ where: { name: 'FREE' } });
      if (freePlan) {
        const now = new Date();
        const periodEnd = new Date(now);
        periodEnd.setMonth(periodEnd.getMonth() + 1);
        await tx.subscription.create({
          data: {
            tenant_id: created.id,
            plan_id: freePlan.id,
            status: 'ACTIVE',
            amount: 0,
            currency: 'ALL',
            interval: 'monthly',
            current_period_start: now,
            current_period_end: periodEnd,
          },
        });
      }

      return created;
    });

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

    let planToAssign: { id: string; name: string } | null = null;
    if (dto.subscription_plan !== undefined) {
      const plan = await this.prisma.plan.findUnique({ where: { name: dto.subscription_plan } });
      if (!plan || !plan.is_active) {
        throw new BadRequestException(
          `Plan ${dto.subscription_plan} is not active. Choose an active plan (FREE, BASIC or PREMIUM).`,
        );
      }
      planToAssign = { id: plan.id, name: plan.name };
    }

    const data: Record<string, unknown> = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.email !== undefined) data.email = dto.email;
    if (dto.phone !== undefined) data.phone = dto.phone;
    if (dto.address !== undefined) data.address = dto.address;
    if (dto.fiscal_code !== undefined) data.fiscal_code = dto.fiscal_code;
    if (dto.subscription_plan !== undefined) data.subscription_plan = dto.subscription_plan;
    if (dto.is_active !== undefined) data.is_active = dto.is_active;

    // Keep the subscription row in sync with the clinic plan; otherwise the
    // Subscriptions page and plan distribution report a different plan than the
    // one SubscriptionGuard actually enforces.
    const updated = await this.prisma.runWithoutRls(async (tx) => {
      const result = await tx.tenant.update({ where: { id }, data });
      if (planToAssign) {
        const latest = await tx.subscription.findFirst({
          where: { tenant_id: id },
          orderBy: { created_at: 'desc' },
        });
        if (latest) {
          await tx.subscription.update({
            where: { id: latest.id },
            data: { plan_id: planToAssign.id, status: 'ACTIVE' },
          });
        } else {
          const now = new Date();
          const periodEnd = new Date(now);
          periodEnd.setMonth(periodEnd.getMonth() + 1);
          await tx.subscription.create({
            data: {
              tenant_id: id,
              plan_id: planToAssign.id,
              status: 'ACTIVE',
              amount: 0,
              currency: 'ALL',
              interval: 'monthly',
              current_period_start: now,
              current_period_end: periodEnd,
            },
          });
        }
      }
      return result;
    });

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
          phone: true,
          role: true,
          is_active: true,
          tenant_id: true,
          patient_id: true,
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

    let patientId: string | null = null;
    if (dto.role === 'PATIENT') {
      if (!dto.patient_id) {
        throw new BadRequestException('patient_id is required when creating a PATIENT account');
      }
      const patient = await this.prisma.runWithoutRls((tx) =>
        tx.patient.findFirst({
          where: { id: dto.patient_id, tenant_id: dto.tenant_id },
          select: { id: true },
        }),
      );
      if (!patient) {
        throw new NotFoundException('Patient not found in this clinic');
      }
      const linked = await this.prisma.runWithoutRls((tx) =>
        tx.user.findFirst({
          where: { tenant_id: dto.tenant_id, patient_id: dto.patient_id },
          select: { id: true, email: true },
        }),
      );
      if (linked) {
        throw new ConflictException(`This patient already has a portal account (${linked.email}).`);
      }
      patientId = patient.id;
    } else if (dto.patient_id) {
      throw new BadRequestException('patient_id is only valid when role is PATIENT');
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
          patient_id: patientId,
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
          patient_id: true,
          created_at: true,
        },
      }),
    );

    await this.writeAuditLog(
      dto.tenant_id, adminId, 'ADMIN_CREATE_USER',
      'users', user.id, null, {
        email: user.email,
        role: user.role,
        tenant_id: dto.tenant_id,
        patient_id: patientId,
      },
      ip ?? null, userAgent ?? null,
    );

    return user;
  }

  /**
   * Patient list for the admin "create user" form when role=PATIENT.
   * Includes existing portal links so the UI can prevent duplicate accounts.
   */
  async findTenantPatients(tenantId: string) {
    const tenant = await this.prisma.runWithoutRls((tx) =>
      tx.tenant.findUnique({ where: { id: tenantId }, select: { id: true } }),
    );
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }
    return this.prisma.runWithoutRls((tx) =>
      tx.patient.findMany({
        where: { tenant_id: tenantId },
        orderBy: { full_name: 'asc' },
        take: 500,
        select: {
          id: true,
          full_name: true,
          date_of_birth: true,
          phone: true,
          email: true,
          linked_users: { select: { id: true, email: true, is_active: true } },
        },
      }),
    );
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
    if (
      dto.role !== undefined &&
      dto.role !== existingUser.role &&
      (existingUser.role === UserRole.PATIENT || existingUser.role === UserRole.SUPER_ADMIN)
    ) {
      throw new BadRequestException(
        `A ${existingUser.role} account's role cannot be changed from the platform panel.`,
      );
    }
    // AdminCreatableRole includes PATIENT for account creation, but converting
    // an existing staff account into a PATIENT (or vice versa) would orphan the
    // patient link; those transitions are never allowed here.
    if (dto.role === UserRole.PATIENT && existingUser.role !== UserRole.PATIENT) {
      throw new BadRequestException(
        'A staff account cannot be converted into a PATIENT account. Create a patient portal account from the patient record instead.',
      );
    }
    if (dto.tenant_id !== undefined && dto.tenant_id !== existingUser.tenant_id) {
      if (existingUser.role === UserRole.PATIENT || existingUser.role === UserRole.SUPER_ADMIN) {
        throw new BadRequestException(
          `A ${existingUser.role} account cannot be moved to another clinic; its records are linked to the current clinic.`,
        );
      }
      const targetTenant = await this.prisma.runWithoutRls((tx) =>
        tx.tenant.findUnique({ where: { id: dto.tenant_id! }, select: { id: true, is_active: true } }),
      );
      if (!targetTenant) {
        throw new NotFoundException('Target tenant not found');
      }
      if (!targetTenant.is_active) {
        throw new BadRequestException('Cannot move a user into a deactivated clinic');
      }
      data.tenant_id = dto.tenant_id;
    }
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
          patient_id: true,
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
        select: {
          id: true,
          status: true,
          tenant_id: true,
          plan_id: true,
          tenant: { select: { subscription_plan: true } },
        },
      }),
    );

    if (!subscription) {
      throw new NotFoundException('Subscription not found');
    }

    const plan = await this.prisma.runWithoutRls((tx) =>
      tx.plan.findUnique({ where: { id: subscription.plan_id }, select: { name: true } }),
    );
    const resolvedPlan = plan && Object.values(SubscriptionPlan).includes(plan.name as SubscriptionPlan)
      ? (plan.name as SubscriptionPlan)
      : SubscriptionPlan.FREE;
    const effectivePlan =
      status === 'ACTIVE' || status === 'TRIAL' ? resolvedPlan : SubscriptionPlan.FREE;

    // A status change must actually change entitlements. Previously this only
    // flipped subscription.status while tenants.subscription_plan and the
    // SubscriptionGuard kept granting the old plan — the UI confirmation said
    // "this will revoke access" and nothing was revoked.
    const updated = await this.prisma.runWithoutRls(async (tx) => {
      const row = await tx.subscription.update({ where: { id }, data: { status } });
      await tx.tenant.update({
        where: { id: subscription.tenant_id },
        data: { subscription_plan: effectivePlan },
      });
      return row;
    });

    await this.writeAuditLog(
      subscription.tenant_id, adminId, 'ADMIN_UPDATE_SUBSCRIPTION',
      'subscriptions', id,
      { status: subscription.status, subscription_plan: subscription.tenant?.subscription_plan ?? null },
      { status, subscription_plan: effectivePlan },
      ip ?? null, userAgent ?? null,
    );

    return updated;
  }

  async findAllAuditLogs(query: AdminAuditQueryDto = {}) {
    // Keep the bound here as well as in the DTO: this service performs a
    // cross-tenant read and must never accept an unbounded page size.
    const page = Math.min(Math.max(query.page ?? 1, 1), 10000);
    const limit = Math.min(Math.max(query.limit ?? 50, 1), 100);
    const where: any = {};

    if (query.action) where.action = query.action;
    if (query.tenant_id) where.tenant_id = query.tenant_id;
    if (query.user_id) where.user_id = query.user_id;
    if (query.platform_admin_id) where.platform_admin_id = query.platform_admin_id;

    if (query.from || query.to) {
      const from = query.from ? new Date(query.from) : null;
      const to = query.to ? new Date(query.to) : null;
      if (from && to && from > to) {
        throw new BadRequestException('from must be earlier than or equal to to');
      }

      where.created_at = {};
      if (from) where.created_at.gte = from;
      if (to) {
        // A date-only "to" filter includes the whole selected day. Explicit
        // timestamps retain their exact inclusive upper bound.
        if (query.to && /^\d{4}-\d{2}-\d{2}$/.test(query.to)) {
          to.setUTCDate(to.getUTCDate() + 1);
          where.created_at.lt = to;
        } else {
          where.created_at.lte = to;
        }
      }
    }

    return this.prisma.runWithoutRls(async (tx) => {
      const [data, total] = await Promise.all([
        tx.auditLog.findMany({
          where,
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          skip: (page - 1) * limit,
          take: limit,
          include: {
            tenant: { select: { id: true, name: true } },
            user: { select: { id: true, email: true, first_name: true, last_name: true } },
            platformAdmin: { select: { id: true, email: true, first_name: true, last_name: true } },
          },
        }),
        tx.auditLog.count({ where }),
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
    });
  }

  async findAllPlans() {
    return this.prisma.plan.findMany({
      orderBy: { sort_order: 'asc' },
    });
  }

  async createPlan(dto: CreatePlanDto, adminId: string | null, ip?: string | null, userAgent?: string | null) {
    const features = this.normalizePlanFeatures(
      dto.features ?? { emr: true, appointments: true, prescriptions: true },
    );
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
        features,
        is_active: dto.is_active ?? true,
        sort_order: dto.sort_order ?? 0,
      },
    });

    await this.writeAuditLog(
      null, adminId, 'ADMIN_CREATE_PLAN',
      'plans', plan.id, null, { name: plan.name, features },
      ip ?? null, userAgent ?? null,
    );

    return plan;
  }

  async updatePlan(id: string, dto: UpdatePlanDto, adminId: string | null, ip?: string | null, userAgent?: string | null) {
    const plan = await this.prisma.plan.findUnique({ where: { id } });
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    const oldValues = {
      name: plan.name,
      is_active: plan.is_active,
      price_monthly: plan.price_monthly,
      features: plan.features,
    };

    const data: Record<string, unknown> = {};
    if (dto.name !== undefined && dto.name !== plan.name) {
      // Plan.name is the join key used by tenants.subscription_plan and
      // SubscriptionGuard. Renaming a plan that is assigned would silently cut
      // those clinics off ("Subscription plan not found").
      const used =
        (await this.prisma.subscription.count({ where: { plan_id: id } })) +
        (await this.prisma.tenant.count({ where: { subscription_plan: plan.name as SubscriptionPlan } }));
      if (used > 0) {
        throw new BadRequestException(
          `Cannot rename plan ${plan.name}: it is assigned to ${used} subscription(s)/clinic(s). Move them first.`,
        );
      }
      const duplicate = await this.prisma.plan.findUnique({ where: { name: dto.name } });
      if (duplicate) throw new ConflictException('Plan with this name already exists');
      data.name = dto.name;
    }
    if (dto.is_active !== undefined) {
      if (!dto.is_active) {
        await this.assertPlanNotInUse(plan.id, plan.name, 'deactivate');
      }
      data.is_active = dto.is_active;
    }
    if (dto.features !== undefined) data.features = this.normalizePlanFeatures(dto.features);
    for (const key of ['display_name_sq', 'display_name_en', 'price_monthly', 'price_yearly', 'max_users', 'max_patients', 'max_storage_mb', 'sort_order'] as const) {
      if ((dto as any)[key] !== undefined) data[key] = (dto as any)[key];
    }

    const updated = await this.prisma.plan.update({
      where: { id },
      data: data as any,
    });

    await this.writeAuditLog(
      null, adminId, 'ADMIN_UPDATE_PLAN',
      'plans', id, oldValues, data as any,
      ip ?? null, userAgent ?? null,
    );

    return updated;
  }

  async deletePlan(id: string, adminId: string | null, ip?: string | null, userAgent?: string | null) {
    const plan = await this.prisma.plan.findUnique({ where: { id } });
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    await this.assertPlanNotInUse(plan.id, plan.name, 'deactivate');

    const updated = await this.prisma.plan.update({
      where: { id },
      data: { is_active: false },
    });

    await this.writeAuditLog(
      null, adminId, 'ADMIN_DEACTIVATE_PLAN',
      'plans', id, { is_active: true }, { is_active: false },
      ip ?? null, userAgent ?? null,
    );

    return updated;
  }

  /**
   * Plan features are a small, explicit allow-list. Never let an admin write
   * arbitrary keys into Plan.features (e.g. misspelled "biling" would silently
   * do nothing) and never let them switch on telemedicine/AI from the plan
   * editor while those surfaces are not launch-safe.
   */
  private normalizePlanFeatures(input: unknown): Record<string, boolean> {
    const allowed = ['emr', 'appointments', 'prescriptions', 'billing', 'lab', 'imaging'];
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new BadRequestException('features must be an object of boolean feature flags');
    }
    const out: Record<string, boolean> = {};
    for (const key of allowed) {
      if ((input as Record<string, unknown>)[key] === true) out[key] = true;
    }
    return out;
  }

  private async assertPlanNotInUse(planId: string, planName: string, action: string) {
    const [subscriptions, tenants] = await Promise.all([
      this.prisma.subscription.count({
        where: { plan_id: planId, status: { in: ['ACTIVE', 'TRIAL'] } },
      }),
      this.prisma.tenant.count({
        where: { subscription_plan: planName as SubscriptionPlan },
      }),
    ]);
    if (subscriptions > 0 || tenants > 0) {
      throw new BadRequestException(
        `Cannot ${action} plan ${planName}: ${tenants} clinic(s) and ${subscriptions} active subscription(s) use it. Move those clinics to another plan first.`,
      );
    }
  }
}
