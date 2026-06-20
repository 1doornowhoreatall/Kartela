import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { TelemedicineService } from './telemedicine.service.js';
import { TelemedicineController } from './telemedicine.controller.js';

@Module({
  imports: [PrismaModule],
  controllers: [TelemedicineController],
  providers: [TelemedicineService],
  exports: [TelemedicineService],
})
export class TelemedicineModule {}
