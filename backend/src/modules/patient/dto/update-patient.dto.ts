import { IsDateString, IsEmail, IsOptional, IsString } from 'class-validator';

/**
 * Explicit whitelist for PATCH /patients/:id.
 *
 * Using `Partial<CreatePatientDto>` in the controller signature erases to
 * `Object` at runtime, so the global ValidationPipe cannot whitelist the body
 * and the service's object spread becomes a mass-assignment sink (tenant_id,
 * merged_into_patient_id, created_at, ...). Every accepted field is listed here.
 */
export class UpdatePatientDto {
  @IsOptional()
  @IsString()
  full_name?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Invalid date format' })
  date_of_birth?: string;

  @IsOptional()
  @IsString()
  gender?: string;

  @IsOptional()
  @IsString()
  national_id?: string;

  @IsOptional()
  @IsString()
  passport_number?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Invalid email address' })
  email?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  insurance_provider?: string;

  @IsOptional()
  @IsString()
  insurance_policy_number?: string;

  @IsOptional()
  @IsString()
  emergency_name?: string;

  @IsOptional()
  @IsString()
  emergency_phone?: string;

  @IsOptional()
  @IsString()
  emergency_relation?: string;
}
