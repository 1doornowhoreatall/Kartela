import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SmsProvider } from '../sms.provider.js';

@Injectable()
export class TwilioSmsProvider extends SmsProvider {
  private readonly logger = new Logger(TwilioSmsProvider.name);
  private client: any;

  constructor(private readonly config: ConfigService) {
    super();
    const accountSid = this.config.get<string>('TWILIO_ACCOUNT_SID');
    const authToken = this.config.get<string>('TWILIO_AUTH_TOKEN');
    if (accountSid && authToken) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const twilio = require('twilio');
        this.client = twilio(accountSid, authToken);
        this.logger.log('Twilio SMS provider initialized');
      } catch {
        this.logger.warn('Twilio package not installed, falling back to stub');
      }
    }
  }

  async send(phone: string, message: string) {
    if (!this.client) {
      return { success: false, error: 'Twilio not configured' };
    }
    try {
      const from = this.config.get<string>('TWILIO_PHONE_NUMBER') || '+1234567890';
      const result = await this.client.messages.create({ body: message, from, to: phone });
      return { success: true, external_id: result.sid };
    } catch (error: any) {
      this.logger.error(`Twilio SMS failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }
}
