import { ConfigService } from '@nestjs/config';
import * as crypto from 'node:crypto';

export interface SignaturePayload {
  tenantId: string;
  doctorId: string;
  patientId: string;
  payload: string;
  signedAt: Date;
}

export interface SignatureResult {
  provider: string;
  mode: 'local' | 'sandbox' | 'production';
  signature: string;
  certificateSubject?: string;
  warning?: string;
}

export interface SignatureProvider {
  sign(payload: SignaturePayload): Promise<SignatureResult>;
}

export const SIGNATURE_PROVIDER = Symbol('SIGNATURE_PROVIDER');

/**
 * Local HMAC signature provider for development/testing only.
 * Produces an HMAC-SHA256 signature using a local secret key.
 * 
 * ⚠️  WARNING: This is NOT a legally valid digital signature.
 * For production use in Albania, configure the Akshi PKI provider
 * with proper X.509 certificates.
 */
export class LocalSignatureProvider implements SignatureProvider {
  constructor(protected readonly configService?: ConfigService) {}

  async sign(payload: SignaturePayload): Promise<SignatureResult> {
    const signingKey = this.configService?.get<string>('signature.signingKey') || process.env.PRESCRIPTION_SIGNING_KEY;
    if (!signingKey) {
      throw new Error('PRESCRIPTION_SIGNING_KEY environment variable is not defined!');
    }

    const signature = crypto
      .createHmac('sha256', signingKey)
      .update(`${payload.tenantId}:${payload.doctorId}:${payload.patientId}:${payload.payload}:${payload.signedAt.toISOString()}`)
      .digest('hex');

    return {
      provider: 'LOCAL_HMAC',
      mode: 'local',
      signature,
      certificateSubject: 'local-development-signing-key',
      warning: 'This prescription is signed with a local development key and is NOT legally binding. Configure Akshi PKI for production use.',
    };
  }
}

/**
 * Akshi PKI signature provider - requires real PKI certificates.
 * 
 * ⚠️  IMPORTANT: This provider MUST be configured with valid Akshi PKI
 * certificates and endpoint. Without proper configuration, it will
 * throw an error rather than produce fake signatures.
 */
export class AkshiPkiSignatureProvider implements SignatureProvider {
  private readonly logger = { warn: (msg: string) => console.warn(`[AkshiPKI] ${msg}`) };
  
  constructor(private readonly configService: ConfigService) {}

  async sign(payload: SignaturePayload): Promise<SignatureResult> {
    const akshiEndpoint = this.configService.get<string>('signature.akshiEndpoint') || process.env.AKSHI_ENDPOINT;
    const certPath = this.configService.get<string>('signature.certPath') || process.env.AKSHI_CERT_PATH;
    const keyPath = this.configService.get<string>('signature.keyPath') || process.env.AKSHI_KEY_PATH;
    
    // Validate that real PKI configuration exists
    if (!akshiEndpoint || !certPath || !keyPath) {
      throw new Error(
        'Akshi PKI signature provider requires proper configuration.\n' +
        'Set the following environment variables:\n' +
        '  - AKSHI_ENDPOINT: Akshi PKI API endpoint\n' +
        '  - AKSHI_CERT_PATH: Path to your X.509 certificate\n' +
        '  - AKSHI_KEY_PATH: Path to your private key\n' +
        '\nFor development/testing, set SIGNATURE_PROVIDER=local to use HMAC signatures.\n' +
        '⚠️  WARNING: Local HMAC signatures are NOT legally binding for prescriptions.'
      );
    }

    // TODO: Implement actual Akshi PKI integration
    // This should:
    // 1. Load X.509 certificate and private key
    // 2. Create a digital signature using the PKI infrastructure
    // 3. Return the signature with certificate subject
    throw new Error(
      'Akshi PKI signature integration is not yet implemented.\n' +
      'Please configure Akshi PKI endpoint and certificates, then implement the integration.\n' +
      'For now, use SIGNATURE_PROVIDER=local for development.'
    );
  }
}

export function createSignatureProvider(configService: ConfigService): SignatureProvider {
  const provider = configService.get<string>('signature.provider') || process.env.SIGNATURE_PROVIDER;
  if (provider === 'sandbox' || provider === 'production') {
    return new AkshiPkiSignatureProvider(configService);
  }
  return new LocalSignatureProvider(configService);
}
