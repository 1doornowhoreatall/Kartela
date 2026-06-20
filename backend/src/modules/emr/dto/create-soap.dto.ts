import { IsDateString, IsNotEmpty, IsOptional, IsString, IsUUID, IsArray, ValidateNested } from 'class-validator';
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
}
