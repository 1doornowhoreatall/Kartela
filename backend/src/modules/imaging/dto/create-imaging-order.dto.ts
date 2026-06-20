import { IsString, IsNotEmpty, IsOptional, IsEnum, IsUUID } from 'class-validator';
import { Modality } from '@prisma/client';

export class CreateImagingOrderDto {
  @IsUUID()
  @IsNotEmpty()
  patient_id!: string;

  @IsEnum(Modality)
  @IsNotEmpty()
  modality!: Modality;

  @IsString()
  @IsNotEmpty()
  body_part!: string;

  @IsString()
  @IsOptional()
  notes?: string;
}
