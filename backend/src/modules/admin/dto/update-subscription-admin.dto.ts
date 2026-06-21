import { IsEnum, IsNotEmpty } from 'class-validator';
import { SubscriptionStatus } from '@prisma/client';

export class UpdateSubscriptionAdminDto {
  @IsNotEmpty()
  @IsEnum(SubscriptionStatus, { message: 'Invalid subscription status' })
  status!: SubscriptionStatus;
}
