import { Controller, Post, Body, Logger, Headers, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator.js';
import { SubscriptionService } from '../subscription/subscription.service.js';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../../redis/redis.service.js';
import * as crypto from 'node:crypto';

@Controller('webhooks')
export class WebhookController {
  private readonly logger = new Logger(WebhookController.name);
  private readonly webhookSecret: string;
  private readonly IDEMPOTENCY_TTL_SECONDS = 86400; // 24 hours

  constructor(
    private readonly subscriptionService: SubscriptionService,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
  ) {
    this.webhookSecret = this.configService.get<string>('POKPAY_WEBHOOK_SECRET', '');
  }

  @Public()
  @Post('pokpay')
  async handlePokpayWebhook(
    @Body() payload: any,
    @Headers('x-pokpay-signature') signature: string,
    @Headers('x-pokpay-idempotency-key') idempotencyKey: string,
  ) {
    if (!this.webhookSecret) {
      this.logger.warn('PokPay webhook secret not configured');
      throw new UnauthorizedException('Webhook not configured');
    }

    if (!signature) {
      this.logger.warn('PokPay webhook missing signature');
      throw new UnauthorizedException('Missing signature');
    }

    // Verify HMAC signature
    const expectedSig = crypto
      .createHmac('sha256', this.webhookSecret)
      .update(JSON.stringify(payload))
      .digest('hex');

    const sigBuffer = Buffer.from(signature, 'hex');
    const expectedBuffer = Buffer.from(expectedSig, 'hex');

    if (sigBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(sigBuffer, expectedBuffer)) {
      this.logger.warn('PokPay webhook invalid signature');
      throw new UnauthorizedException('Invalid signature');
    }

    // Deduplicate via idempotency key (store in Redis or DB)
    if (idempotencyKey) {
      const processed = await this.checkIdempotency(idempotencyKey);
      if (processed) {
        this.logger.log(`PokPay webhook deduplicated: ${idempotencyKey}`);
        return { received: true, deduplicated: true };
      }
    }

    this.logger.log(`PokPay webhook verified: ${JSON.stringify(payload).substring(0, 200)}`);
    const result = await this.subscriptionService.handleWebhook(payload);

    if (idempotencyKey) {
      await this.markIdempotency(idempotencyKey);
    }

    return result;
  }

  private async checkIdempotency(key: string): Promise<boolean> {
    const client = this.redisService.getClient();
    if (!client) {
      this.logger.error('Redis unavailable — refusing webhook without idempotency check');
      throw new BadRequestException('Service temporarily unavailable — please retry');
    }
    try {
      const exists = await client.get(`webhook:idempotency:${key}`);
      return !!exists;
    } catch (err: any) {
      this.logger.error(`Idempotency check failed: ${err.message}`);
      throw new BadRequestException('Idempotency check failed — please retry');
    }
  }

  private async markIdempotency(key: string): Promise<void> {
    const client = this.redisService.getClient();
    if (!client) {
      this.logger.warn('Redis unavailable — idempotency key not stored');
      return;
    }
    try {
      await client.set(
        `webhook:idempotency:${key}`,
        Date.now().toString(),
        'EX',
        this.IDEMPOTENCY_TTL_SECONDS,
      );
      this.logger.log(`Idempotency key marked: ${key}`);
    } catch (err: any) {
      this.logger.error(`Failed to mark idempotency key: ${err.message}`);
    }
  }
}
