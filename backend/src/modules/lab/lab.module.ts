import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { LabService } from './lab.service.js';
import { LabController } from './lab.controller.js';
import { LabPdfService } from './lab-pdf.service.js';
import { NotificationModule } from '../notification/notification.module.js';

@Module({
  imports: [PrismaModule, NotificationModule],
  controllers: [LabController],
  providers: [LabService, LabPdfService],
  exports: [LabService, LabPdfService],
})
export class LabModule {}
