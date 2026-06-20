import { IsOptional, IsUUID, IsDateString, IsInt, Min, IsString, IsEnum } from 'class-validator';
import { AppointmentStatus } from '@prisma/client';

export class UpdateAppointmentDto {
  @IsOptional()
  @IsUUID('4', { message: 'Invalid patient ID format' })
  patient_id?: string;

  @IsOptional()
  @IsUUID('4', { message: 'Invalid doctor ID format' })
  doctor_id?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Invalid scheduled date format' })
  scheduled_at?: string;

  @IsOptional()
  @IsInt({ message: 'Duration must be an integer' })
  @Min(1, { message: 'Duration must be at least 1 minute' })
  duration_minutes?: number;

  @IsOptional()
  @IsString({ message: 'Reason must be a string' })
  reason?: string;

  @IsOptional()
  @IsString({ message: 'Notes must be a string' })
  notes?: string;

  @IsOptional()
  @IsEnum(AppointmentStatus, { message: 'Invalid appointment status' })
  status?: AppointmentStatus;
}
