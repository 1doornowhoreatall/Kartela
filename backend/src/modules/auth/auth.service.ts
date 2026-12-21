import { Injectable, UnauthorizedException, ConflictException, BadRequestException, NotFoundException, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service.js';
import { EmailService } from '../email/email.service.js';
import { AuditService } from '../audit/audit.service.js';
import { loadAccessContext } from '../../common/permissions/entitlements.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { MfaVerifyDto } from './dto/mfa-verify.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { authenticator } from 'otplib';
import * as crypto from 'node:crypto';
import { RedisService, normalizeLoginIdentifier } from '../../redis/redis.service.js';

type AuthUser = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: UserRole;
  tenant_id: string;
  password_hash: string;
  is_active: boolean;
  mfa_enabled: boolean;
  mfa_secret: string | null;
  mfa_recovery_codes: string[];
  failed_login_attempts: number;
  lockout_until: Date | null;
  refresh_token_hash: string | null;
  patient_id: string | null;
};

function generateRecoveryCodes(count = 10): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    codes.push(crypto.randomBytes(4).toString('hex').toUpperCase());
  }
  return codes;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
    private readonly redisService: RedisService,
  ) {}

  async register(dto: RegisterDto) {
    if (!dto.accept_terms) {
      throw new BadRequestException('You must accept the terms and conditions');
    }
    const existingUser = await this.prisma.runWithoutRls((tx) =>
      tx.user.findUnique({ where: { email: dto.email } }),
    );
    if (existingUser) {
      throw new ConflictException('User email already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const verificationToken = crypto.randomBytes(32).toString('hex');
    const verificationTokenExpires = new Date();
    verificationTokenExpires.setHours(verificationTokenExpires.getHours() + 24); // 24 hour expiry
    const verificationRequired = this.configService.get<boolean>(
      'emailVerification.required',
      true,
    );

    const result = await this.prisma.runWithoutRls(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          name: dto.clinic_name,
          fiscal_code: dto.fiscal_code,
          email: dto.email,
          subscription_plan: 'FREE',
          email_verified: !verificationRequired,
          email_verified_at: verificationRequired ? null : new Date(),
          verification_token: verificationRequired ? verificationToken : null,
          verification_token_expires: verificationRequired ? verificationTokenExpires : null,
          terms_accepted: dto.accept_terms || false,
          terms_accepted_at: dto.accept_terms ? new Date() : null,
        },
      });

      const user = await tx.user.create({
        data: {
          tenant_id: tenant.id,
          email: dto.email,
          password_hash: passwordHash,
          first_name: dto.first_name,
          last_name: dto.last_name,
          phone: dto.phone,
          role: UserRole.CLINIC_OWNER,
        },
      });

      // Create subscription if plan_id is provided
      // SECURITY: Only allow free plans during self-registration.
      // Paid plans must go through the PokPay checkout flow after registration.
      let subscription = null;
      if (dto.plan_id) {
        const plan = await tx.plan.findUnique({ where: { id: dto.plan_id } });
        if (plan) {
          const amount = dto.interval === 'yearly' ? plan.price_yearly : plan.price_monthly;
          if (amount > 0) {
            // Paid plan — require checkout flow, don't auto-activate
            throw new BadRequestException(
              'Paid plans require checkout. Please register with the default plan and upgrade after login.',
            );
          }
          const now = new Date();
          const periodEnd = new Date();
          if (dto.interval === 'yearly') {
            periodEnd.setFullYear(now.getFullYear() + 1);
          } else {
            periodEnd.setMonth(now.getMonth() + 1);
          }

          subscription = await tx.subscription.create({
            data: {
              tenant_id: tenant.id,
              plan_id: plan.id,
              status: amount > 0 ? 'TRIAL' : 'ACTIVE',
              amount,
              currency: 'ALL',
              interval: dto.interval || 'monthly',
              current_period_start: now,
              current_period_end: periodEnd,
            },
          });
        }
      }

      return { tenant, user, subscription };
    });

    const tokens = await this.generateTokens(
      result.user.id,
      result.user.email,
      result.user.role,
      result.user.tenant_id,
    );

    let email_delivery_status = 'skipped';
    if (verificationRequired) {
      email_delivery_status = 'sent';
      try {
        await this.emailService.sendVerificationEmail(dto.email, verificationToken);
        // Fire welcome email (non-blocking)
        void this.emailService.sendWelcomeEmail(dto.email, dto.clinic_name);
      } catch (err: any) {
        this.logger.error(`Failed to send verification email to ${dto.email}: ${err.message}`);
        email_delivery_status = 'failed';
      }
    }

    const access = await loadAccessContext(this.prisma, result.tenant.id, result.user.role);

    return {
      tenant_id: result.tenant.id,
      clinic_name: result.tenant.name,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      email_verification_required: verificationRequired,
      email_delivery_status,
      subscription: result.subscription,
      user: {
        id: result.user.id,
        email: result.user.email,
        first_name: result.user.first_name,
        last_name: result.user.last_name,
        role: result.user.role,
        tenant_id: result.user.tenant_id,
        patient_id: result.user.patient_id ?? null,
        ...access,
      },
    };
  }

  async login(dto: LoginDto) {
    // Find user by email or username
    const identifier = normalizeLoginIdentifier(dto.identifier);
    // Reserve before user lookup/bcrypt. This closes the parallel-request race
    // where many guesses could pass before the first failure was recorded.
    const reservation = await this.redisService.reserveLoginAttempt(identifier);
    if (!reservation.allowed) {
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          error: 'Too Many Requests',
          message: `Too many login attempts. Please try again in ${reservation.retryAfter} seconds.`,
          retry_after: reservation.retryAfter,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const isEmail = identifier.includes('@');
    const user = await this.prisma.runWithoutRls((tx) =>
      isEmail
        ? tx.user.findUnique({ where: { email: identifier } })
        : tx.user.findFirst({ where: { username: identifier } }),
    ) as AuthUser | null;

    if (!user || !user.is_active) {
      await this.redisService.recordLoginFailure(identifier, reservation.epoch);
      throw new UnauthorizedException('Invalid email or password');
    }

    // Check if tenant email is verified
    const tenant = await this.prisma.runWithoutRls((tx) =>
      tx.tenant.findUnique({ where: { id: user.tenant_id } }),
    );
    if (tenant && !tenant.email_verified) {
      throw new UnauthorizedException('Please verify your email address before logging in.');
    }
    // Admin "Suspend clinic" must actually stop access. Previously the toggle
    // only wrote tenants.is_active, which nothing read.
    if (tenant && tenant.is_active === false) {
      throw new UnauthorizedException(
        'This clinic account has been deactivated. Contact the Kartela administrator.',
      );
    }

    if (user.lockout_until && user.lockout_until > new Date()) {
      const minutesRemaining = Math.ceil(
        (user.lockout_until.getTime() - Date.now()) / (60 * 1000),
      );
      throw new UnauthorizedException(
        `Account is temporarily locked. Please try again in ${minutesRemaining} minute(s).`,
      );
    }

    const passwordMatch = await bcrypt.compare(dto.password, user.password_hash);
    if (!passwordMatch) {
      await this.redisService.recordLoginFailure(identifier, reservation.epoch);
      const newFailedAttempts = user.failed_login_attempts + 1;
      const lockoutUntil = newFailedAttempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;

      await this.prisma.runWithoutRls((tx) =>
        tx.user.updateMany({
          where: { id: user.id, tenant_id: user.tenant_id },
          data: {
            failed_login_attempts: newFailedAttempts,
            lockout_until: lockoutUntil,
          },
        }),
      );

      // Audit log: failed login attempt
      await this.auditService.log({
        tenantId: user.tenant_id,
        userId: user.id,
        action: 'LOGIN_FAILED',
        targetTable: 'users',
        targetId: user.id,
      }).catch((err: any) => this.logger.error(`Audit log failed: ${err.message}`));

      if (lockoutUntil) {
        throw new UnauthorizedException(
          'Account has been temporarily locked for 15 minutes due to 5 failed login attempts.',
        );
      }
      throw new UnauthorizedException('Invalid email or password');
    }

    // A PATIENT account must be linked to exactly one Patient record. An
    // unlinked account used to pass every `role === PATIENT && patient_id`
    // ownership check and read the whole tenant; fail closed at the boundary.
    if (user.role === UserRole.PATIENT && !user.patient_id) {
      throw new UnauthorizedException(
        'This patient account is not linked to a patient record. Contact your clinic.',
      );
    }
    const mfaTenant = await this.prisma.runWithoutRls((tx) =>
      tx.tenant.findUnique({ where: { id: user.tenant_id }, select: { is_active: true } }),
    );
    if (mfaTenant && mfaTenant.is_active === false) {
      throw new UnauthorizedException('This clinic account has been deactivated.');
    }

    if (user.failed_login_attempts > 0 || user.lockout_until) {
      await this.prisma.runWithoutRls((tx) =>
        tx.user.updateMany({
          where: { id: user.id, tenant_id: user.tenant_id },
          data: {
            failed_login_attempts: 0,
            lockout_until: null,
          },
        }),
      );
    }

    if (user.mfa_enabled) {
      const tempToken = this.jwtService.sign(
        { sub: user.id, mfa_pending: true, login_identifier: identifier },
        { expiresIn: '5m' },
      );
      return {
        mfa_required: true,
        temp_token: tempToken,
      };
    }

    const tokens = await this.generateTokens(user.id, user.email, user.role, user.tenant_id);

    // Audit log: successful login
    await this.auditService.log({
      tenantId: user.tenant_id,
      userId: user.id,
      action: 'LOGIN',
      targetTable: 'users',
      targetId: user.id,
    }).catch((err: any) => this.logger.error(`Audit log failed: ${err.message}`));

    const access = await loadAccessContext(this.prisma, user.tenant_id, user.role);
    await this.redisService.clearLoginFailures(identifier);

    return {
      mfa_required: false,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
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

  async verifyMfa(dto: MfaVerifyDto) {
    let payload: any;
    try {
      payload = this.jwtService.verify(dto.temp_token);
    } catch {
      throw new UnauthorizedException('Temporary token is expired or invalid');
    }

    if (!payload.mfa_pending) {
      throw new UnauthorizedException('Invalid token purpose');
    }

    const user = await this.prisma.runWithoutRls((tx) =>
      tx.user.findUnique({ where: { id: payload.sub } }),
    ) as AuthUser | null;

    if (!user || !user.is_active || !user.mfa_secret) {
      throw new UnauthorizedException('MFA configuration invalid');
    }
    if (user.role === UserRole.PATIENT && !user.patient_id) {
      throw new UnauthorizedException(
        'This patient account is not linked to a patient record. Contact your clinic.',
      );
    }

    const identifier = normalizeLoginIdentifier(payload.login_identifier || user.email);
    const reservation = await this.redisService.reserveLoginAttempt(identifier);
    if (!reservation.allowed) {
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          error: 'Too Many Requests',
          message: `Too many login attempts. Please try again in ${reservation.retryAfter} seconds.`,
          retry_after: reservation.retryAfter,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const mfaEncryptionKey = this.configService.get<string>('mfa.encryptionKey');
    if (!mfaEncryptionKey) {
      throw new Error('MFA_ENCRYPTION_KEY environment variable is not defined!');
    }
    const decryptedSecret = decryptMfaSecret(user.mfa_secret, mfaEncryptionKey);

    const codeValid = authenticator.verify({
      token: dto.code,
      secret: decryptedSecret,
    });

    let recoveryCodeUsed = false;
    if (!codeValid) {
      // Try recovery code
      const hashedCodes = user.mfa_recovery_codes || [];
      const matchIndex = await Promise.all(
        hashedCodes.map((hash) => bcrypt.compare(dto.code, hash)),
      ).then((results) => results.findIndex((matched) => matched));

      if (matchIndex === -1) {
        await this.redisService.recordLoginFailure(identifier, reservation.epoch);
        throw new UnauthorizedException('Invalid MFA verification code or recovery code');
      }

      // Remove used recovery code
      const updatedCodes = hashedCodes.filter((_, i) => i !== matchIndex);
      await this.prisma.runWithoutRls((tx) =>
        tx.user.updateMany({
          where: { id: user.id, tenant_id: user.tenant_id },
          data: { mfa_recovery_codes: updatedCodes },
        }),
      );
      recoveryCodeUsed = true;
    }

    const tokens = await this.generateTokens(user.id, user.email, user.role, user.tenant_id);
    const access = await loadAccessContext(this.prisma, user.tenant_id, user.role);
    await this.redisService.clearLoginFailures(identifier);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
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

  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.prisma.runWithoutRls((tx) =>
      tx.user.findUnique({ where: { email: dto.email } }),
    );

    const response = {
      message: 'If an account exists for this email, password reset instructions have been sent.',
    };

    if (!user || !user.is_active) {
      return response;
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetHash = crypto.createHash('sha256').update(resetToken).digest('hex');
    const expires = new Date(Date.now() + 60 * 60 * 1000);

    await this.prisma.runWithoutRls((tx) =>
      tx.user.updateMany({
        where: { id: user.id, tenant_id: user.tenant_id },
        data: {
          password_reset_token: resetHash,
          password_reset_expires: expires,
        },
      }),
    );

    this.emailService.sendPasswordResetEmail(user.email, resetToken).catch((err: any) => {
      this.logger.error(`Failed to send password reset email to ${user.email}: ${err.message}`);
    });

    return response;
  }

  async resetPassword(dto: ResetPasswordDto) {
    const resetHash = crypto.createHash('sha256').update(dto.token).digest('hex');

    const user = await this.prisma.runWithoutRls((tx) =>
      tx.user.findFirst({
        where: {
          password_reset_token: resetHash,
          password_reset_expires: { gt: new Date() },
        },
      }),
    );

    if (!user) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    await this.prisma.runWithoutRls((tx) =>
      tx.user.updateMany({
        where: { id: user.id, tenant_id: user.tenant_id },
        data: {
          password_hash: passwordHash,
          password_reset_token: null,
          password_reset_expires: null,
          refresh_token_hash: null,
          failed_login_attempts: 0,
          lockout_until: null,
        },
      }),
    );

    return { success: true, message: 'Password has been reset successfully' };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.runWithoutRls((tx) =>
      tx.user.findUnique({ where: { id: userId } }),
    ) as AuthUser | null;

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const passwordMatch = await bcrypt.compare(dto.oldPassword, user.password_hash);
    if (!passwordMatch) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 12);

    await this.prisma.runWithoutRls((tx) =>
      tx.user.updateMany({
        where: { id: userId, tenant_id: user.tenant_id },
        data: {
          password_hash: passwordHash,
          refresh_token_hash: null,
        },
      }),
    );

    return { success: true, message: 'Password changed successfully' };
  }

  async generateMfaSetup(userId: string) {
    const user = await this.prisma.runWithoutRls((tx) =>
      tx.user.findUnique({ where: { id: userId } }),
    );
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const secret = authenticator.generateSecret();
    const otpauthUrl = authenticator.keyuri(user.email, 'Kartela.al', secret);

    const mfaEncryptionKey = this.configService.get<string>('mfa.encryptionKey');
    if (!mfaEncryptionKey) {
      throw new Error('MFA_ENCRYPTION_KEY environment variable is not defined!');
    }
    const encryptedSecret = encryptMfaSecret(secret, mfaEncryptionKey);

    await this.prisma.runWithoutRls((tx) =>
      tx.user.updateMany({
        where: { id: userId, tenant_id: user.tenant_id },
        data: { mfa_secret: encryptedSecret },
      }),
    );

    return { secret, otpauthUrl };
  }

  async enableMfa(userId: string, code: string) {
    const user = await this.prisma.runWithoutRls((tx) =>
      tx.user.findUnique({ where: { id: userId } }),
    );

    if (!user || !user.mfa_secret) {
      throw new UnauthorizedException('MFA not set up');
    }

    const mfaEncryptionKey = this.configService.get<string>('mfa.encryptionKey');
    if (!mfaEncryptionKey) {
      throw new Error('MFA_ENCRYPTION_KEY environment variable is not defined!');
    }
    const decryptedSecret = decryptMfaSecret(user.mfa_secret, mfaEncryptionKey);

    const isValid = authenticator.verify({ token: code, secret: decryptedSecret });
    if (!isValid) {
      throw new UnauthorizedException('Invalid code. Setup failed.');
    }

    const recoveryCodes = generateRecoveryCodes(10);
    const hashedCodes = await Promise.all(recoveryCodes.map((c) => bcrypt.hash(c, 12)));

    await this.prisma.runWithoutRls((tx) =>
      tx.user.updateMany({
        where: { id: userId, tenant_id: user.tenant_id },
        data: { mfa_enabled: true, mfa_recovery_codes: hashedCodes },
      }),
    );

    return { success: true, recovery_codes: recoveryCodes };
  }

  async disableMfa(userId: string, code?: string, password?: string) {
    const user = await this.prisma.runWithoutRls((tx) =>
      tx.user.findUnique({ where: { id: userId } }),
    ) as AuthUser | null;

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    // Require either a valid MFA code or password to disable MFA
    if (!code && !password) {
      throw new BadRequestException('Either MFA code or password is required to disable MFA');
    }

    if (password) {
      const passwordMatch = await bcrypt.compare(password, user.password_hash);
      if (!passwordMatch) {
        throw new UnauthorizedException('Incorrect password');
      }
    } else if (code && user.mfa_secret) {
      const mfaEncryptionKey = this.configService.get<string>('mfa.encryptionKey');
      if (!mfaEncryptionKey) {
        throw new Error('MFA_ENCRYPTION_KEY environment variable is not defined!');
      }
      const decryptedSecret = decryptMfaSecret(user.mfa_secret, mfaEncryptionKey);
      const codeValid = authenticator.verify({ token: code, secret: decryptedSecret });

      if (!codeValid) {
        // Try recovery code as fallback
        const hashedCodes = user.mfa_recovery_codes || [];
        const matchIndex = await Promise.all(
          hashedCodes.map((hash) => bcrypt.compare(code, hash)),
        ).then((results) => results.findIndex((matched) => matched));

        if (matchIndex === -1) {
          throw new UnauthorizedException('Invalid MFA code or recovery code');
        }
      }
    }

    await this.prisma.runWithoutRls((tx) =>
      tx.user.updateMany({
        where: { id: userId, tenant_id: user.tenant_id },
        data: { mfa_enabled: false, mfa_secret: null, mfa_recovery_codes: [] },
      }),
    );

    await this.auditService.log({
      tenantId: user.tenant_id,
      userId: userId,
      action: 'MFA_DISABLED',
      targetTable: 'users',
      targetId: userId,
    }).catch((err: any) => this.logger.error(`Audit log failed: ${err.message}`));

    return { success: true };
  }

  async refreshToken(token: string) {
    let payload: any;
    const refreshSecret = this.configService.get<string>('jwt.refreshSecret');
    if (!refreshSecret) {
      throw new Error('REFRESH_JWT_SECRET environment variable is not defined!');
    }
    try {
      payload = this.jwtService.verify(token, { secret: refreshSecret });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const user = await this.prisma.runWithoutRls((tx) =>
      tx.user.findUnique({ where: { id: payload.sub } }),
    ) as AuthUser | null;

    if (!user || !user.is_active || !user.refresh_token_hash) {
      throw new UnauthorizedException('Session expired');
    }
    if (user.role === UserRole.PATIENT && !user.patient_id) {
      throw new UnauthorizedException('Patient account is not linked');
    }

    // Do not let an unverified registration mint tokens indefinitely through
    // refresh: login already blocks unverified tenants, refresh must too.
    const tenant = await this.prisma.runWithoutRls((tx) =>
      tx.tenant.findUnique({
        where: { id: user.tenant_id },
        select: { email_verified: true, is_active: true },
      }),
    );
    if (tenant && !tenant.email_verified) {
      throw new UnauthorizedException('Please verify your email address before logging in.');
    }
    if (tenant && tenant.is_active === false) {
      throw new UnauthorizedException('This clinic account has been deactivated.');
    }

    const isMatch = await bcrypt.compare(token, user.refresh_token_hash);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid session');
    }

    return this.generateTokens(user.id, user.email, user.role, user.tenant_id);
  }

  async revokeToken(userId: string) {
    const user = await this.prisma.runWithoutRls((tx) =>
      tx.user.findUnique({
        where: { id: userId },
        select: { tenant_id: true },
      }),
    );

    if (user) {
      await this.prisma.runWithoutRls((tx) =>
        tx.user.updateMany({
          where: { id: userId, tenant_id: user.tenant_id },
          data: { refresh_token_hash: null },
        }),
      );
    }

    // Audit log: logout
    if (user) {
      await this.auditService.log({
        tenantId: user.tenant_id,
        userId: userId,
        action: 'LOGOUT',
        targetTable: 'users',
        targetId: userId,
      }).catch((err: any) => this.logger.error(`Audit log failed: ${err.message}`));
    }

    return { success: true };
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

  async verifyEmail(token: string) {
    const tenant = await this.prisma.runWithoutRls((tx) =>
      tx.tenant.findFirst({
        where: { verification_token: token },
      }),
    );

    if (!tenant) {
      throw new BadRequestException('Invalid or expired verification token');
    }

    if (tenant.email_verified) {
      return { success: true, message: 'Email is already verified' };
    }

    // Check token expiration
    if (tenant.verification_token_expires && new Date() > new Date(tenant.verification_token_expires)) {
      throw new BadRequestException('Verification token has expired. Please request a new one.');
    }

    await this.prisma.runWithoutRls((tx) =>
      tx.tenant.update({
        where: { id: tenant.id },
        data: {
          email_verified: true,
          email_verified_at: new Date(),
          verification_token: null,
          verification_token_expires: null,
        },
      }),
    );

    return { success: true, message: 'Email verified successfully. You can now log in.' };
  }

  async resendVerificationEmail(email: string) {
    const tenant = await this.prisma.runWithoutRls((tx) =>
      tx.tenant.findUnique({ where: { email } }),
    );

    if (!tenant) {
      return { success: true, message: 'If an account exists, a verification email has been sent.' };
    }

    if (tenant.email_verified) {
      return { success: true, message: 'Email is already verified.' };
    }

    const newToken = crypto.randomBytes(32).toString('hex');
    const newTokenExpires = new Date();
    newTokenExpires.setHours(newTokenExpires.getHours() + 24);

    await this.prisma.runWithoutRls((tx) =>
      tx.tenant.update({
        where: { id: tenant.id },
        data: {
          verification_token: newToken,
          verification_token_expires: newTokenExpires,
        },
      }),
    );

    this.emailService.sendVerificationEmail(email, newToken).catch((err: any) => {
      this.logger.error(`Failed to send verification email to ${email}: ${err.message}`);
    });

    return { success: true, message: 'Verification email sent.' };
  }
}

function encryptMfaSecret(secret: string, keyString: string): string {
  const iv = crypto.randomBytes(12);
  const key = crypto.createHash('sha256').update(keyString).digest();
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  let encrypted = cipher.update(secret, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

function decryptMfaSecret(encryptedData: string, keyString: string): string {
  const parts = encryptedData.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid MFA secret format — expected iv:authTag:ciphertext');
  }
  const [ivHex, authTagHex, encryptedTextHex] = parts;
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const key = crypto.createHash('sha256').update(keyString).digest();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(encryptedTextHex, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}
