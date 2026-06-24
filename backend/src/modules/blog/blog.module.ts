import { Module } from '@nestjs/common';
import { BlogService } from './blog.service.js';
import { BlogController } from './blog.controller.js';
import { BlogAdminController } from './blog-admin.controller.js';
import { PlatformAdminGuard } from '../admin/guards/platform-admin.guard.js';
import { JwtModule } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ConfigService } from '@nestjs/config';

const adminSecret = process.env.ADMIN_JWT_SECRET || process.env.JWT_SECRET;
if (!adminSecret) throw new Error('ADMIN_JWT_SECRET or JWT_SECRET must be set');

@Module({
  imports: [
    JwtModule.register({
      secret: adminSecret,
      signOptions: { expiresIn: '7d' },
    }),
  ],
  controllers: [BlogController, BlogAdminController],
  providers: [BlogService, PlatformAdminGuard, PrismaService, ConfigService],
  exports: [BlogService],
})
export class BlogModule {}
