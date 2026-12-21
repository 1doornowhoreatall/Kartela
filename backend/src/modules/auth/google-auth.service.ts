import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service.js';
import { UserRole } from '@prisma/client';
import * as crypto from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { loadAccessContext } from '../../common/permissions/entitlements.js';

@Injectable()
export class GoogleAuthService {
  private readonly logger = new Logger(GoogleAuthService.name);
  private readonly clientId: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {
    this.clientId = configService.get<string>('GOOGLE_CLIENT_ID', '');
  }

  async authenticateWithGoogle(credential: string) {
    if (!this.clientId) {
      throw new UnauthorizedException('Google authentication is not configured');
    }

    const payload = await this.verifyGoogleToken(credential);
    const email = payload.email;

    if (!email) {
      throw new UnauthorizedException('Google account has no email');
    }

    if (!payload.email_verified) {
      throw new UnauthorizedException('Google account email is not verified');
    }

    let user: any = null;
    let tenant: any = null;
    let isNewUser = false;

    try {
      user = await this.prisma.runWithoutRls((tx) =>
        tx.user.findUnique({ where: { email } }),
      );
    } catch (err: any) {
      this.logger.error(`Failed to find user by email: ${err.message}`);
    }

    if (user && !user.is_active) {
      throw new UnauthorizedException('Your account has been deactivated');
    }

    if (user?.mfa_enabled) {
      throw new UnauthorizedException(
        'MFA is enabled for this account. Sign in with email and password to complete MFA.',
      );
    }

    if (user && user.role === UserRole.PATIENT && !user.patient_id) {
      throw new UnauthorizedException(
        'This patient account is not linked to a patient record. Contact your clinic.',
      );
    }

    if (!user) {
      isNewUser = true;
    }

    if (user) {
      tenant = await this.prisma.runWithoutRls((tx) =>
        tx.tenant.findUnique({ where: { id: user.tenant_id } }),
      );
      if (!tenant?.email_verified) {
        await this.prisma.runWithoutRls((tx) =>
          tx.tenant.update({
            where: { id: tenant!.id },
            data: {
              email_verified: true,
              email_verified_at: tenant!.email_verified_at || new Date(),
              verification_token: null,
            },
          }),
        );
      }
    } else {
      const result = await this.prisma.runWithoutRls(async (tx) => {
        const newTenant = await tx.tenant.create({
          data: {
            name: payload.name ? `${payload.name} Clinic` : 'Google Clinic',
            email,
            fiscal_code: `G${Date.now().toString(36).toUpperCase()}`,
            subscription_plan: 'FREE',
            email_verified: true,
            email_verified_at: new Date(),
            terms_accepted: true,
            terms_accepted_at: new Date(),
          },
        });

        const newUser = await tx.user.create({
          data: {
            tenant_id: newTenant.id,
            email,
            password_hash: crypto.randomBytes(32).toString('hex'),
            first_name: payload.given_name || email.split('@')[0],
            last_name: payload.family_name || '',
            phone: '',
            role: UserRole.CLINIC_OWNER,
          },
        });

        const plan = await tx.plan.findFirst({
          where: { name: 'FREE' },
        });
        if (plan) {
          const now = new Date();
          const periodEnd = new Date();
          periodEnd.setMonth(now.getMonth() + 1);
          await tx.subscription.create({
            data: {
              tenant_id: newTenant.id,
              plan_id: plan.id,
              status: 'ACTIVE',
              amount: 0,
              currency: 'ALL',
              interval: 'monthly',
              current_period_start: now,
              current_period_end: periodEnd,
            },
          });
        }

        return { tenant: newTenant, user: newUser };
      });

      tenant = result.tenant;
      user = result.user;
    }

    const tokens = await this.generateTokens(user.id, user.email, user.role, user.tenant_id);
    const access = await loadAccessContext(this.prisma, user.tenant_id, user.role);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      is_new_user: isNewUser,
      user: {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        role: user.role,
        tenant_id: user.tenant_id,
        patient_id: user.patient_id ?? null,
        ...access,
      },
    };
  }

  private async verifyGoogleToken(credential: string): Promise<any> {
    try {
      const { OAuth2Client } = await import('google-auth-library');
      const client = new OAuth2Client(this.clientId);
      const ticket = await client.verifyIdToken({
        idToken: credential,
        audience: this.clientId,
      });
      const payload = ticket.getPayload();
      if (!payload) {
        throw new UnauthorizedException('Invalid Google token');
      }
      return payload;
    } catch (err: any) {
      this.logger.error(`Google token verification failed: ${err.message}`);
      throw new UnauthorizedException('Google authentication failed');
    }
  }

  private async generateTokens(userId: string, email: string, role: UserRole, tenantId: string) {
    const accessToken = this.jwtService.sign(
      { sub: userId, email, role, tenant_id: tenantId },
      { expiresIn: '15m' },
    );

    const refreshSecret = this.configService.get<string>('jwt.refreshSecret');
    if (!refreshSecret) {
      throw new Error('REFRESH_JWT_SECRET environment variable is not defined!');
    }

    const refreshToken = this.jwtService.sign(
      { sub: userId },
      { secret: refreshSecret, expiresIn: '7d' },
    );

    const refreshHash = await bcrypt.hash(refreshToken, 12);
    await this.prisma.runWithoutRls((tx) =>
      tx.user.updateMany({
        where: { id: userId, tenant_id: tenantId },
        data: { refresh_token_hash: refreshHash },
      }),
    );

    return { accessToken, refreshToken };
  }
}
