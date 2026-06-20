import { IsNotEmpty, IsString, IsOptional, IsEnum } from 'class-validator';

export class CreateSubscriptionDto {
  @IsNotEmpty({ message: 'Plan ID is required' })
  @IsString()
  plan_id!: string;

  @IsOptional()
  @IsEnum(['monthly', 'yearly'])
  interval?: string = 'monthly';
}

export class ConfirmPaymentDto {
  @IsNotEmpty({ message: 'Order ID is required' })
  @IsString()
  order_id!: string;

  @IsOptional()
  @IsString()
  provider_transaction_id?: string;
}
