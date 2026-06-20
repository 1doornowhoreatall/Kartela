import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { ImagingService } from './imaging.service.js';
import { ImagingController } from './imaging.controller.js';

@Module({
  imports: [PrismaModule],
  controllers: [ImagingController],
  providers: [ImagingService],
  exports: [ImagingService],
})
export class ImagingModule {}
