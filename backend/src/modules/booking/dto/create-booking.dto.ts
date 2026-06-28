import { IsDateString, IsEmail, IsInt, IsOptional, IsString, IsUUID, MinLength, MaxLength } from 'class-validator';

export class CreateBookingDto {
  @IsUUID()
  doctor_id!: string;

  @IsDateString()
  scheduled_at!: string;

  @IsInt()
  duration_minutes!: number;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  reason!: string;

  // Patient info (for new patients or self-booking)
  @IsString()
  @MinLength(2)
  patient_full_name!: string;

  @IsOptional()
  @IsString()
  patient_phone?: string;

  @IsOptional()
  @IsEmail()
  patient_email?: string;

  @IsOptional()
  @IsString()
  patient_national_id?: string;
}

export class CancelBookingDto {
  @IsOptional()
  @IsString()
  reason?: string;
}
