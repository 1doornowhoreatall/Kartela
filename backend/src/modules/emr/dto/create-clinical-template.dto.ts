import { IsArray, IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

/**
 * Body for POST /emr/clinical-templates — creates a configurable, versioned
 * clinical template for a specialty. `content` is a sections array (see
 * clinical-template.constants.ts for the exact shape); the service validates it
 * and rejects malformed structures with 400.
 */
export class CreateClinicalTemplateDto {
  @IsString()
  @IsNotEmpty({ message: 'specialty must not be empty' })
  specialty!: string; // e.g. GENERAL / DENTISTRY / CARDIOLOGY / DERMATOLOGY / PEDIATRICS

  @IsString()
  @IsNotEmpty({ message: 'name must not be empty' })
  name!: string;

  @IsArray({ message: 'content must be an array of section objects' })
  content!: any[];

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
