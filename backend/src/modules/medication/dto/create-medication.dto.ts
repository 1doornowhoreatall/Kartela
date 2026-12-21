import { IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Payload for adding an entry to the tenant-scoped medication catalog (formulary).
 * The catalog starts empty per tenant — clinics add their own medications.
 */
export class CreateMedicationDto {
  @IsNotEmpty({ message: 'Name is required' })
  @IsString()
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  generic_name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  brand_name?: string;

  @IsOptional() // e.g. tablet, capsule, syrup, injection
  @IsString()
  @MaxLength(100)
  form?: string;

  @IsOptional() // e.g. "500mg"
  @IsString()
  @MaxLength(50)
  strength?: string;

  @IsOptional() // e.g. "tablet", "ml"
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
}
