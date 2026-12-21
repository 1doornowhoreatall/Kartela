import { IsArray, IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

/**
 * Body for PATCH /emr/clinical-templates/:id — every field optional. Changing
 * `content` BUMPS `version` automatically (the service detects the change and
 * increments); other fields update in place without a version bump.
 */
export class UpdateClinicalTemplateDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'specialty must not be empty when provided' })
  specialty?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'name must not be empty when provided' })
  name?: string;

  @IsOptional()
  @IsArray({ message: 'content must be an array of section objects' })
  content?: any[];

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
