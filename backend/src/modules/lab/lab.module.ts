import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { LabService } from './lab.service.js';
import { LabController } from './lab.controller.js';

@Module({
  imports: [PrismaModule],
  controllers: [LabController],
  providers: [LabService],
  exports: [LabService],
})
export class LabModule {}
