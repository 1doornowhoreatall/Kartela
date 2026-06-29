import { ArrayMinSize, IsArray, IsEnum, IsNumber, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { PaymentMethod } from '@prisma/client';

export class PaymentAllocationDto {
  @IsEnum(PaymentMethod)
  payment_method!: PaymentMethod;

  @IsNumber()
  @Min(0.01)
  amount!: number;
}

export class MixedPaymentDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PaymentAllocationDto)
  payments!: PaymentAllocationDto[];
}
