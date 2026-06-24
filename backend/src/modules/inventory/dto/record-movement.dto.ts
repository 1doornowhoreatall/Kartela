import { IsNotEmpty, IsEnum, IsInt, Min, IsOptional, IsString } from 'class-validator';
import { InventoryMovementType } from '@prisma/client';

export class RecordMovementDto {
  @IsNotEmpty({ message: 'Movement type is required' })
  @IsEnum(InventoryMovementType, { message: 'Invalid movement type' })
  type!: InventoryMovementType;

  @IsNotEmpty({ message: 'Quantity is required' })
  @IsInt({ message: 'Quantity must be an integer' })
  @Min(1, { message: 'Quantity must be at least 1' })
  quantity!: number;

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsString()
  reference?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
