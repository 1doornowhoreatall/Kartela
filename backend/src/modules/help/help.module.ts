import { Module } from '@nestjs/common';
import { AdminModule } from '../admin/admin.module.js';
import { HelpService } from './help.service.js';
import { HelpController } from './help.controller.js';
import { HelpAdminController } from './help-admin.controller.js';

@Module({
  imports: [AdminModule],
  controllers: [HelpController, HelpAdminController],
  providers: [HelpService],
})
export class HelpModule {}
