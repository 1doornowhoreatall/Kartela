import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { TenantContext } from '../common/context/tenant-context';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private pool: Pool;

  get client(): Omit<PrismaClient, '$connect' | '$disconnect' | '$use' | '$on'> {
    const store = TenantContext.getStore();
    if (!store?.tx) {
      // In production, throw a hard error — never silently bypass RLS
      if (process.env.NODE_ENV === 'production') {
        this.logger.error(
          'TenantContext.getStore() returned undefined — RLS bypass prevented. ' +
          'Ensure TenantInterceptor is applied to this controller or use prisma.runWithoutRls() for cross-tenant operations.'
        );
        throw new Error(
          'Tenant context not available. This is a server configuration error — the controller is missing TenantInterceptor. ' +
          'If this is an intentional cross-tenant operation, use prisma.runWithoutRls().'
        );
      }
      // In development, log a warning but allow the fallback for testing
      this.logger.warn(
        'TenantContext.getStore() returned undefined — falling back to raw PrismaClient. ' +
        'This bypasses RLS. Ensure TenantInterceptor is applied.'
      );
      return this;
    }
    return store.tx;
  }

  constructor() {
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
    });
    const adapter = new PrismaPg(pool);
    super({
      adapter,
      log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['error'],
    } as any);
    this.pool = pool;
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
    await this.pool.end();
  }

  /**
   * Runs database operations inside a transaction isolated for a specific tenant.
   * Runs `SET LOCAL app.current_tenant_id` so PostgreSQL Row Level Security (RLS) applies.
   */
  async runWithTenant<T>(tenantId: string, fn: (tx: Omit<PrismaClient, '$connect' | '$disconnect' | '$use' | '$on'>) => Promise<T>): Promise<T> {
    return this.$transaction(async (tx: any) => {
      // Set the session variable for PostgreSQL RLS policy safely
      await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true);`;
      return fn(tx as any);
    });
  }

  /**
   * Bypasses tenant RLS for cross-tenant operations ONLY.
   * Use sparingly — only for: login (email lookup), registration, password reset,
   * email verification, Google OAuth, and admin operations.
   * NEVER use for clinical data access (patients, prescriptions, billing, etc.).
   */
  async runWithoutRls<T>(fn: (tx: Omit<PrismaClient, '$connect' | '$disconnect' | '$use' | '$on'>) => Promise<T>): Promise<T> {
    if (process.env.NODE_ENV === 'production') {
      this.logger.warn('runWithoutRls called — ensure this is a cross-tenant auth/admin operation');
    }
    return this.$transaction(async (tx: any) => {
      await tx.$executeRaw`SELECT set_config('app.bypass_rls', 'true', true);`;
      return fn(tx as any);
    });
  }
}

