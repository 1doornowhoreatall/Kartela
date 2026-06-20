import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { SmsService } from './sms.service.js';
import { SmsController } from './sms.controller.js';
import { SmsProvider } from './sms.provider.js';
import { StubSmsProvider } from './providers/stub.provider.js';
import { TwilioSmsProvider } from './providers/twilio.provider.js';

@Module({
  imports: [PrismaModule, ConfigModule],
  controllers: [SmsController],
  providers: [
    {
      provide: SmsProvider,
      useFactory: (config: ConfigService) => {
        const accountSid = config.get<string>('TWILIO_ACCOUNT_SID');
        const authToken = config.get<string>('TWILIO_AUTH_TOKEN');
        if (accountSid && authToken) {
          return new TwilioSmsProvider(config);
        }
        return new StubSmsProvider();
      },
      inject: [ConfigService],
    },
    SmsService,
  ],
  exports: [SmsService],
})
export class SmsModule {}
