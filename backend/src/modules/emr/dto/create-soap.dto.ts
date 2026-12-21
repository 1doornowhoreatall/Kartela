import { IsDateString, IsNotEmpty, IsOptional, IsString, IsUUID, IsArray, IsInt, IsObject, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class DiagnosisDto {
  @IsNotEmpty()
  @IsString()
  icd10_code!: string;

  @IsNotEmpty()
  @IsString()
  description!: string;

  @IsOptional()
  @IsString()
  severity?: string;
}

export class CreateSoapDto {
  @IsNotEmpty({ message: 'Patient ID is required' })
  @IsUUID('4')
  patient_id!: string;

  @IsOptional()
  @IsUUID('4')
  appointment_id?: string;

  @IsNotEmpty({ message: 'Subjective complaints are required' })
  @IsString()
  subjective!: string;

  @IsNotEmpty({ message: 'Objective findings are required' })
  @IsString()
  objective!: string;

  @IsNotEmpty({ message: 'Clinical assessment is required' })
  @IsString()
  assessment!: string;

  @IsNotEmpty({ message: 'Care plan is required' })
  @IsString()
  plan!: string;

  @IsOptional()
  @IsDateString()
  follow_up_date?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DiagnosisDto)
  diagnoses?: DiagnosisDto[];

  // --- Clinical template linkage (cycle 16) -------------------------------------
  // Optional reference to the versioned ClinicalTemplate this note was created
  // from. The service validates that template_id exists in the tenant (404
  // otherwise) and snapshots template_version when it is not supplied.
  @IsOptional()
  @IsString()
  template_id?: string;

  // ClinicalTemplate.version at create/edit time. Stored AS GIVEN when provided;
  // otherwise the service reads the template's current version. Must be an integer.
  @IsOptional()
  @IsInt()
  template_version?: number;

  // The clinician's filled-in answers: { [sectionKey]: string | number | boolean }.
  // Must be a JSON object (non-objects are rejected with 400 by both the DTO pipe
  // and the service).
  @IsOptional()
  @IsObject({ message: 'template_data must be a JSON object' })
  template_data?: Record<string, string | number | boolean>;
}
