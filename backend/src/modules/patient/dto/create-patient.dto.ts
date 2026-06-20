import { IsNotEmpty, IsString, IsDateString, IsOptional, IsEmail } from 'class-validator';

export class CreatePatientDto {
  @IsNotEmpty({ message: 'Full name is required' })
  @IsString()
  full_name!: string;

  @IsNotEmpty({ message: 'Date of birth is required' })
  @IsDateString({}, { message: 'Invalid date format' })
  date_of_birth!: string;

  @IsNotEmpty({ message: 'Gender is required' })
  @IsString()
  gender!: string;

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
