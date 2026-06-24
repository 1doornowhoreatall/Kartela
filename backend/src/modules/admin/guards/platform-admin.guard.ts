import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../../prisma/prisma.service.js';

@Injectable()
export class PlatformAdminGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    // Extract admin token from cookie
    const token = request.cookies?.adminAccessToken;
    if (!token) {
      throw new UnauthorizedException('No admin token provided');
    }

    // Verify with admin-specific secret
    const secret = this.configService.get<string>('ADMIN_JWT_SECRET');
    if (!secret) {
      throw new UnauthorizedException(
        'ADMIN_JWT_SECRET is not configured. Admin authentication requires a separate secret from regular user JWT for security isolation.'
      );
    }

    let payload: any;
    try {
      payload = this.jwtService.verify(token, { secret });
    } catch {
      throw new UnauthorizedException('Invalid or expired admin token');
    }

    if (!payload.is_platform_admin) {
      throw new UnauthorizedException('Not a platform admin token');
    }

    // Look up the admin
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

    // Attach to request for downstream use
    (request as any).user = { ...admin, is_platform_admin: true };
    return true;
  }
}
