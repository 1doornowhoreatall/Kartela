import { IsBoolean, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Partial update for a catalog medication. Every field is optional;
 * is_active also allows re-activating a soft-deleted entry.
 */
export class UpdateMedicationDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  generic_name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  brand_name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  form?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  strength?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  unit?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  default_dosage?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  default_frequency?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  default_duration_days?: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
