import { PaymentMethod } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as https from 'node:https';

export interface FiscalizationRequest {
  invoiceId: string;
  tenantFiscalCode?: string | null;
  amount: number;
  paymentMethod: PaymentMethod;
  issuedAt: Date;
  items?: { name: string; quantity: number; unitPrice: number; totalPrice: number }[];
  subsequentDeliveryType?: number;
}

export interface FiscalizationResult {
  provider: string;
  mode: 'stub' | 'sandbox' | 'production';
  invoiceNumber: string;
  nslf: string;
  nivf: string;
  verificationUrl: string;
  rawRequest?: unknown;
  rawResponse?: unknown;
}

export interface FiscalizationProvider {
  fiscalize(request: FiscalizationRequest): Promise<FiscalizationResult>;
}

export const FISCALIZATION_PROVIDER = Symbol('FISCALIZATION_PROVIDER');

// --- Stub Provider (development / testing) ---

export class StubFiscalizationProvider implements FiscalizationProvider {
  async fiscalize(request: FiscalizationRequest): Promise<FiscalizationResult> {
    const nipt = request.tenantFiscalCode || 'UNCONFIGURED-NIPT';
    const year = request.issuedAt.getFullYear();
    const invoiceNumber = `STUB-${year}-${request.invoiceId.slice(0, 8).toUpperCase()}`;
    const rawNivf = `${nipt}_${invoiceNumber}_${request.amount.toFixed(2)}_${request.issuedAt.toISOString()}_${request.paymentMethod}`;
    const nivf = crypto.createHash('sha256').update(rawNivf).digest('hex').toUpperCase();
    const nslf = crypto.randomUUID();
    const dateFormatted = request.issuedAt.toISOString().split('T')[0];
    const timeFormatted = request.issuedAt.toTimeString().split(' ')[0].replace(/:/g, '');

    return {
      provider: 'DPT_FISCALIZATION',
      mode: 'stub',
      invoiceNumber,
      nslf,
      nivf,
      verificationUrl: `https://ext-tatime.gov.al/verify/v1/invoice?nipt=${encodeURIComponent(nipt)}&nslf=${nslf}&nivf=${nivf}&amount=${request.amount.toFixed(2)}&date=${dateFormatted}&time=${timeFormatted}`,
    };
  }
}

// --- Real DPT Provider (sandbox / production) ---

interface DptConfig {
  isProduction: boolean;
  endpoint: string;
  nipt: string;
  certPath: string;
  keyPath: string;
}

class DptClient {
  private readonly endpoint: string;
  private readonly nipt: string;
  private readonly certPem: string;
  private readonly keyPem: string;
  private readonly isProduction: boolean;
  private token: string | null = null;
  private tokenExpiry: number = 0;

  constructor(config: DptConfig) {
    this.isProduction = config.isProduction;
    this.endpoint = config.endpoint.replace(/\/+$/, '');
    this.nipt = config.nipt || '';

    if (!config.certPath || !fs.existsSync(config.certPath)) {
      throw new Error(`DPT certificate not found at: ${config.certPath}`);
    }
    if (!config.keyPath || !fs.existsSync(config.keyPath)) {
      throw new Error(`DPT private key not found at: ${config.keyPath}`);
    }

    this.certPem = fs.readFileSync(config.certPath, 'utf8');
    this.keyPem = fs.readFileSync(config.keyPath, 'utf8');
  }

  private get httpsAgent(): https.Agent {
    return new https.Agent({
      cert: this.certPem,
      key: this.keyPem,
      rejectUnauthorized: this.isProduction,
    });
  }

  private post<T = any>(path: string, body: unknown, token?: string): Promise<T> {
    return new Promise((resolve, reject) => {
      const postData = JSON.stringify(body);
      const url = new URL(`${this.endpoint}${path}`);

      const options: https.RequestOptions = {
        hostname: url.hostname,
        port: url.port || 443,
        path: url.pathname + url.search,
        method: 'POST',
        agent: this.httpsAgent,
        timeout: token ? 20000 : 15000,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
          ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        },
      };

      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            if (res.statusCode && res.statusCode >= 400) {
              const err: any = new Error(parsed?.message || `DPT API returned ${res.statusCode}`);
              err.status = res.statusCode;
              reject(err);
            } else {
              resolve(parsed as T);
            }
          } catch (e) {
            if (res.statusCode && res.statusCode >= 400) {
              const err: any = new Error(`DPT API returned ${res.statusCode}`);
              err.status = res.statusCode;
              reject(err);
            } else {
              resolve(data as unknown as T);
            }
          }
        });
      });

      req.on('error', reject);
      req.on('timeout', () => { req.destroy(); reject(new Error('DPT API request timed out')); });
      req.write(postData);
      req.end();
    });
  }

  async authenticate(): Promise<string> {
    if (this.token && Date.now() < this.tokenExpiry) {
      return this.token;
    }

    const data: any = await this.post('/auth/token', {
      nipt: this.nipt,
    });

    this.token = data?.token || data?.access_token;
    this.tokenExpiry = Date.now() + 55 * 60 * 1000; // 55 min default expiry
    return this.token!;
  }

  async registerInvoice(request: FiscalizationRequest): Promise<FiscalizationResult> {
    const token = await this.authenticate();
    const nipt = request.tenantFiscalCode || this.nipt;

    const body = {
      header: {
        nipt,
        operatorCode: nipt,
        businessUnitCode: nipt,
        sequenceNumber: null,
        subsequentDeliveryType: request.subsequentDeliveryType !== undefined ? request.subsequentDeliveryType : 0,
      },
      invoice: {
        invoiceNumber: await this.nextInvoiceNumber(),
        issueDateTime: request.issuedAt.toISOString(),
        paymentMethod: this.mapPaymentMethod(request.paymentMethod),
        currency: 'ALL',
        buyerNipt: 'AAAAAAAAA', // consumer (no VAT deduction)
        buyerName: 'Konsumator',
        totalAmount: request.amount,
        vatAmount: 0,
        totalVatExcluded: request.amount,
        items: (request.items || [{
          name: 'Sherbim mjekesor',
          quantity: 1,
          unitPrice: request.amount,
          totalPrice: request.amount,
        }]).map((item, i) => ({
          itemCode: `SERV-${i + 1}`,
          name: item.name,
          unit: 'cope',
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          vatRate: 0,
          totalBeforeVat: item.totalPrice,
          totalAfterVat: item.totalPrice,
          vatAmount: 0,
        })),
        totalBeforeVat: request.amount,
        totalAfterVat: request.amount,
      },
    };

    try {
      const data: any = await this.post('/invoice/register', body, token);

      const nivf = data?.nivf || data?.fiscalVerificationNumber || '';
      const nslf = data?.nslf || data?.fiscalCode || crypto.randomUUID();
      const invoiceNum = data?.invoiceNumber || body.invoice.invoiceNumber || '';

      return {
        provider: 'DPT_FISCALIZATION',
        mode: this.isProduction ? 'production' : 'sandbox',
        invoiceNumber: String(invoiceNum),
        nslf,
        nivf,
        verificationUrl: `https://ext-tatime.gov.al/verify/v1/invoice?nipt=${encodeURIComponent(nipt)}&nslf=${nslf}&nivf=${nivf}`,
        rawRequest: body,
        rawResponse: data,
      };
    } catch (err: any) {
      const status = err.response?.status;
      let msg = err.message;
      try { msg = (await err.response?.text()) || msg; } catch {};

      if (status === 401) {
        this.token = null;
        this.tokenExpiry = 0;
      }

      throw new Error(`DPT fiscalization failed [${status}]: ${msg}`);
    }
  }

  private async nextInvoiceNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const random = crypto.randomInt(100000, 999999);
    return `${this.nipt}/${year}/${random}`;
  }

  private mapPaymentMethod(method: PaymentMethod): string {
    const map: Record<string, string> = {
      CASH: 'CASH',
      CARD: 'CARD',
      BANK_TRANSFER: 'BANK_TRANSFER',
      INSURANCE: 'OTHER',
    };
    return map[method] || 'CASH';
  }
}

// --- DPT Provider with fallback ---

export class DptFiscalizationProvider implements FiscalizationProvider {
  private dptClient: DptClient | null = null;
  private readonly logger = { warn: (msg: string) => console.warn(`[DptFiscalization] ${msg}`) };

  constructor(private readonly configService?: ConfigService) {
    try {
      const isProduction = this.configService?.get<string>('dpt.fiscalizationProvider') === 'production';
      const endpoint = this.configService?.get<string>('dpt.endpoint') || '';
      const nipt = this.configService?.get<string>('dpt.nipt') || '';
      const certPath = this.configService?.get<string>('dpt.certPath') || '';
      const keyPath = this.configService?.get<string>('dpt.keyPath') || '';

      if (!endpoint || !certPath || !keyPath) {
        this.dptClient = null;
        return;
      }

      this.dptClient = new DptClient({ isProduction, endpoint, nipt, certPath, keyPath });
    } catch {
      this.dptClient = null;
    }
  }

  async fiscalize(request: FiscalizationRequest): Promise<FiscalizationResult> {
    if (this.dptClient) {
      try {
        return await this.dptClient.registerInvoice(request);
      } catch (err: any) {
        // In production, do NOT fall back to stub — throw to block fiscalization
        const isProduction = this.configService?.get<string>('dpt.fiscalizationProvider') === 'production';
        if (isProduction) {
          throw new Error(`DPT fiscalization failed in production: ${err.message}`);
        }
        // In non-production, fall back to stub for testing
        this.logger.warn(`DPT fiscalization failed, falling back to stub: ${err.message}`);
        const stub = new StubFiscalizationProvider();
        const result = await stub.fiscalize(request);
        return {
          ...result,
          mode: 'stub',
          rawRequest: { dptError: err.message },
        };
      }
    }

    // No cert configured — block in production, stub in non-production
    const provider = this.configService?.get<string>('dpt.fiscalizationProvider') || process.env.FISCALIZATION_PROVIDER;
    if (provider === 'production' || provider === 'sandbox') {
      throw new Error(
        'DPT fiscalization certificates not configured. ' +
        'Set DPT_CERT_PATH and DPT_KEY_PATH environment variables, ' +
        'or set FISCALIZATION_PROVIDER=stub for testing only.'
      );
    }
    return new StubFiscalizationProvider().fiscalize(request);
  }
}

// --- Factory ---

export function createFiscalizationProvider(configService: ConfigService): FiscalizationProvider {
  const provider = configService.get<string>('dpt.fiscalizationProvider') || process.env.FISCALIZATION_PROVIDER;
  if (provider === 'sandbox' || provider === 'production') {
    return new DptFiscalizationProvider(configService);
  }
  return new StubFiscalizationProvider();
}
