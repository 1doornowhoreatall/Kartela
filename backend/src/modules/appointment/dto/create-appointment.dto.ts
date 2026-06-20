import { IsNotEmpty, IsUUID, IsDateString, IsOptional, IsInt, Min, IsString } from 'class-validator';

export class CreateAppointmentDto {
  @IsNotEmpty({ message: 'Patient ID is required' })
  @IsUUID('4', { message: 'Invalid patient ID format' })
  patient_id!: string;

  @IsNotEmpty({ message: 'Doctor ID is required' })
  @IsUUID('4', { message: 'Invalid doctor ID format' })
  doctor_id!: string;

  @IsNotEmpty({ message: 'Scheduled date and time is required' })
  @IsDateString({}, { message: 'Invalid scheduled date format' })
  scheduled_at!: string;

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
}
