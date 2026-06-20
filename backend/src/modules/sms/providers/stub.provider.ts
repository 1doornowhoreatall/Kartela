import { Injectable, Logger } from '@nestjs/common';
import { SmsProvider } from '../sms.provider.js';

@Injectable()
export class StubSmsProvider extends SmsProvider {
  private readonly logger = new Logger(StubSmsProvider.name);

  async send(phone: string, message: string) {
    this.logger.warn(
      `[STUB SMS] ⚠️  SMS NOT ACTUALLY SENT - Stub mode active!\n` +
      `  To: ${phone}\n` +
      `  Message: ${message}\n` +
      `  Configure SMS_PROVIDER=twilio with TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN to enable real SMS delivery.`
    );
    // Return success: false to indicate stub mode - prevents false "SENT" status in database
    return {
      success: false,
      external_id: undefined,
      error: 'SMS not configured - running in stub mode. Configure Twilio credentials to enable real SMS.',
    };
  }
}
