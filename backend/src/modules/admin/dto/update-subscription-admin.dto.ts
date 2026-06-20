import { IsEnum, IsOptional } from 'class-validator';
import { SubscriptionStatus } from '@prisma/client';

export class UpdateSubscriptionAdminDto {
  @IsOptional()
  @IsEnum(SubscriptionStatus, { message: 'Invalid subscription status' })
  status?: SubscriptionStatus;
}
