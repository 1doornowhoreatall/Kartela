import { IsArray, IsDateString, IsInt, IsObject, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { DiagnosisDto } from './create-soap.dto.js';

export class UpdateSoapDto {
  @IsOptional()
  @IsString()
  subjective?: string;

  @IsOptional()
  @IsString()
  objective?: string;

  @IsOptional()
  @IsString()
  assessment?: string;

  @IsOptional()
  @IsString()
  plan?: string;

  @IsOptional()
  @IsDateString()
  follow_up_date?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DiagnosisDto)
  diagnoses?: DiagnosisDto[];

  // --- Clinical template linkage (cycle 16) -------------------------------------
  // Same semantics as CreateSoapDto: on DRAFT notes the linkage may be re-pointed
  // or extended. template_id is validated against the tenant (404 otherwise) and
  // template_version is stored as given, or snapshotted from the template's
  // current version when template_id is provided without one.
  @IsOptional()
  @IsString()
  template_id?: string;

  @IsOptional()
  @IsInt()
  template_version?: number;

  @IsOptional()
  @IsObject({ message: 'template_data must be a JSON object' })
  template_data?: Record<string, string | number | boolean>;
}
