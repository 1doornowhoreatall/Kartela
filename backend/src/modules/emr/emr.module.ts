import { Module } from '@nestjs/common';
import { EmrService } from './emr.service.js';
import { EmrController } from './emr.controller.js';

@Module({
  controllers: [EmrController],
  providers: [EmrService],
  exports: [EmrService],
})
export class EmrModule {}
