import { IsNotEmpty, IsString, IsOptional, IsIn, IsDateString, MaxLength } from 'class-validator';

export const ALLERGY_SEVERITIES = ['MILD', 'MODERATE', 'SEVERE', 'FATAL'] as const;
export type AllergySeverity = (typeof ALLERGY_SEVERITIES)[number];

export class CreateAllergyDto {
  @IsNotEmpty({ message: 'Allergen is required' })
  @IsString()
  @MaxLength(200)
  allergen!: string;

  @IsOptional()
  @IsIn(ALLERGY_SEVERITIES as unknown as string[], { message: 'Severity must be one of MILD, MODERATE, SEVERE, FATAL' })
  severity?: AllergySeverity;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reaction?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Invalid date format' })
  noted_at?: string;
}

export class UpdateAllergyDto {
  @IsOptional()
  @IsNotEmpty({ message: 'Allergen cannot be empty' })
  @IsString()
  @MaxLength(200)
  allergen?: string;

  @IsOptional()
  @IsIn(ALLERGY_SEVERITIES as unknown as string[], { message: 'Severity must be one of MILD, MODERATE, SEVERE, FATAL' })
  severity?: AllergySeverity;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reaction?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Invalid date format' })
  noted_at?: string;
}
