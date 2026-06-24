import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { PlatformAdminGuard } from './guards/platform-admin.guard.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ConfigService } from '@nestjs/config';

const adminSecret = process.env.ADMIN_JWT_SECRET;
if (!adminSecret) {
  throw new Error(
    'ADMIN_JWT_SECRET must be set. Platform admin JWT uses a separate secret from regular user JWT for security isolation. ' +
    'Generate a strong random string (e.g. openssl rand -base64 64) and set it in your environment.'
  );
}

@Module({
  imports: [
    JwtModule.register({
      secret: adminSecret,
      signOptions: { expiresIn: '7d' },
    }),
  ],
  controllers: [AdminController],
  providers: [AdminService, PlatformAdminGuard, PrismaService, ConfigService],
  exports: [PlatformAdminGuard],
})
export class AdminModule {}
