import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class EnvValidationService {
  private readonly logger = new Logger('EnvValidation');

  constructor(private readonly configService: ConfigService) {}

  validateRequired(): void {
    const requiredVars = [
      { key: 'database.url', name: 'DATABASE_URL' },
      { key: 'jwt.secret', name: 'JWT_SECRET' },
      { key: 'jwt.refreshSecret', name: 'REFRESH_JWT_SECRET' },
      { key: 'prescription.signingKey', name: 'PRESCRIPTION_SIGNING_KEY' },
      { key: 'mfa.encryptionKey', name: 'MFA_ENCRYPTION_KEY' },
    ];

    for (const { key, name } of requiredVars) {
      const value = this.configService.get<string>(key);
      if (!value) {
        throw new Error(
          `CRITICAL CONFIGURATION ERROR: Environment variable ${name} is missing!`,
        );
      }
    }

    this.logger.log('All required environment variables validated');
  }

  validateProduction(): void {
    const nodeEnv = this.configService.get<string>('nodeEnv');
    if (nodeEnv !== 'production') {
      return;
    }

    const prodVars = [
      { key: 'pokpay.keyId', name: 'POKPAY_KEY_ID' },
      { key: 'pokpay.keySecret', name: 'POKPAY_KEY_SECRET' },
      { key: 'pokpay.merchantId', name: 'POKPAY_MERCHANT_ID' },
      { key: 'smtp.host', name: 'SMTP_HOST' },
      { key: 'smtp.user', name: 'SMTP_USER' },
      { key: 'smtp.pass', name: 'SMTP_PASS' },
    ];

    const missing: string[] = [];
    for (const { key, name } of prodVars) {
      const value = this.configService.get<string>(key);
      if (!value) {
        missing.push(name);
      }
    }

    if (missing.length > 0) {
      this.logger.warn(
        `Production environment missing optional variables: ${missing.join(', ')}`,
      );
    }
  }
}
