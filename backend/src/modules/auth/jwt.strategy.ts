import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service.js';
import { UserRole } from '@prisma/client';
import { loadAccessContext } from '../../common/permissions/entitlements.js';

// Combined extractor: reads JWT from Authorization header OR httpOnly cookies
const combinedExtractor = (req: Request): string | null => {
  // First try Authorization Bearer header
  const bearer = ExtractJwt.fromAuthHeaderAsBearerToken()(req);
  if (bearer) return bearer;
  // Then try cookies (regular user access token)
  if (req.cookies?.accessToken) return req.cookies.accessToken;

  return null;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly prisma: PrismaService,
    configService: ConfigService,
  ) {
    const secret = configService.get<string>('jwt.secret');
    if (!secret) {
      throw new Error('JWT_SECRET environment variable is required but not set');
    }

    super({
      jwtFromRequest: combinedExtractor,
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload: any) {
    if (payload.is_platform_admin) {
      const admin = await this.prisma.platformAdmin.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          email: true,
          first_name: true,
          last_name: true,
          is_active: true,
        },
      });

      if (!admin || !admin.is_active) {
        throw new UnauthorizedException('Platform admin is inactive or does not exist');
      }

      return { ...admin, is_platform_admin: true };
    }

    if (!payload.tenant_id) {
      throw new UnauthorizedException('Invalid token payload');
    }

    const user = await this.prisma.runWithTenant(payload.tenant_id, (tx) =>
      tx.user.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          email: true,
          first_name: true,
          last_name: true,
          phone: true,
          role: true,
          tenant_id: true,
          is_active: true,
          patient_id: true,
        },
      }),
    );

    if (!user || !user.is_active) {
      throw new UnauthorizedException('User is inactive or does not exist');
    }

    // Re-check clinic status on every authenticated request so suspending a
    // clinic invalidates existing 15-minute access tokens immediately.
    const tenant = await this.prisma.runWithoutRls((tx) =>
      tx.tenant.findUnique({ where: { id: payload.tenant_id }, select: { is_active: true } }),
    );
    if (tenant && tenant.is_active === false) {
      throw new UnauthorizedException('This clinic account has been deactivated.');
    }

    // Fail closed: an unlinked PATIENT token must never reach a handler whose
    // ownership check is guarded by `user.patient_id`.
    if (user.role === UserRole.PATIENT && !user.patient_id) {
      throw new UnauthorizedException('Patient account is not linked');
    }

    // Permissions + plan features are resolved fresh on every request so a
    // role/permission/plan change or subscription cancellation takes effect
    // immediately on existing 15-minute tokens.
    const access = await loadAccessContext(this.prisma, payload.tenant_id, user.role);
    return { ...user, ...access };
  }
}
