import { IsOptional, IsEnum, IsString } from 'class-validator';
import { LabOrderStatus } from '@prisma/client';

export class UpdateLabOrderDto {
  @IsOptional()
  @IsEnum(LabOrderStatus, { message: 'Invalid lab order status' })
  status?: LabOrderStatus;

  @IsOptional()
  @IsString()
  notes?: string;
}
