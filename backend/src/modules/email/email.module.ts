import { Global, Module } from '@nestjs/common';
import { EmailService } from './email.service.js';
import { ContactController } from './contact.controller.js';

@Global()
@Module({
  controllers: [ContactController],
  providers: [EmailService],
  exports: [EmailService],
})
export class EmailModule {}
