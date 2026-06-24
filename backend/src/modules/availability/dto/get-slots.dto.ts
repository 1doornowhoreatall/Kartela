import { IsNotEmpty, IsUUID, IsDateString, IsOptional, IsInt, Min } from 'class-validator';

export class GetAvailableSlotsDto {
  @IsNotEmpty({ message: 'Doctor ID is required' })
  @IsUUID('4', { message: 'Invalid doctor ID format' })
  doctor_id!: string;

  @IsNotEmpty({ message: 'Date is required' })
  @IsDateString({}, { message: 'Invalid date format (use YYYY-MM-DD)' })
  date!: string; // YYYY-MM-DD

  @IsOptional()
  @IsInt()
  @Min(1)
  duration_minutes?: number; // default 30
}
