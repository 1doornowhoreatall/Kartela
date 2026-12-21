import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AdminController } from './admin.controller.js';
import { CsrfController } from './csrf.controller.js';
import { AdminService } from './admin.service.js';
import { PlatformAdminGuard } from './guards/platform-admin.guard.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ConfigService } from '@nestjs/config';
import { ContactModule } from '../contact/contact.module.js';

const adminSecret = process.env.ADMIN_JWT_SECRET;
if (!adminSecret) {
  throw new Error('ADMIN_JWT_SECRET must be set — admin JWT must not share the user JWT secret');
}

@Module({
  imports: [
    ContactModule,
    JwtModule.register({
      secret: adminSecret,
      signOptions: { expiresIn: '30m' },
    }),
  ],
  controllers: [CsrfController, AdminController],
  providers: [AdminService, PlatformAdminGuard, PrismaService, ConfigService],
  exports: [PlatformAdminGuard, JwtModule],
})
export class AdminModule {}
