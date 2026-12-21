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
  /**
   * HMAC-signed ownership token issued by POST /booking on successful creation.
   * Required: without it, cancellation is rejected (SEC-09).
   */
  @IsString()
  @MinLength(10)
  @MaxLength(4096)
  cancel_token!: string;

  @IsOptional()
  @IsString()
  reason?: string;
}
