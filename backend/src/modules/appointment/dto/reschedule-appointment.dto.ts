import { IsDateString, IsInt, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class RescheduleAppointmentDto {
  @IsDateString({}, { message: 'Invalid scheduled date format' })
  scheduled_at!: string;

  @IsOptional()
  @IsInt({ message: 'Duration must be an integer' })
  @Min(1, { message: 'Duration must be at least 1 minute' })
  duration_minutes?: number;

  @IsOptional()
  @IsUUID('4', { message: 'Invalid doctor ID format' })
  doctor_id?: string;

  @IsOptional()
  @IsString({ message: 'Reason must be a string' })
  reason?: string;
}
