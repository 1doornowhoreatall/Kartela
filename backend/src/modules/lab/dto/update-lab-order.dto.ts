import { IsOptional, IsEnum, IsString, IsDate } from 'class-validator';
import { Type } from 'class-transformer';
import { LabOrderStatus } from '@prisma/client';

export class UpdateLabOrderDto {
  @IsOptional()
  @IsEnum(LabOrderStatus, { message: 'Invalid lab order status' })
  status?: LabOrderStatus;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsDate()
  @Type(() => Date)
  sample_collected_at?: Date;

  @IsOptional()
  @IsDate()
  @Type(() => Date)
  completed_at?: Date;
}
