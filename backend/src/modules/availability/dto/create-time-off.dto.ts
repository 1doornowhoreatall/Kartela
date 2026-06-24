import { IsNotEmpty, IsUUID, IsDateString, IsOptional, IsString, MinLength } from 'class-validator';

export enum BlockType {
  VACATION = 'VACATION',
  SICK_LEAVE = 'SICK_LEAVE',
  PERSONAL_LEAVE = 'PERSONAL_LEAVE',
  CONFERENCE = 'CONFERENCE',
  OTHER = 'OTHER',
  BREAK = 'BREAK',
}

export class CreateTimeOffDto {
  @IsNotEmpty({ message: 'Doctor ID is required' })
  @IsUUID('4', { message: 'Invalid doctor ID format' })
  doctor_id!: string;

  @IsNotEmpty({ message: 'Block type is required' })
  @IsString()
  block_type!: string;

  @IsNotEmpty({ message: 'Title is required' })
  @IsString()
  @MinLength(2)
  title!: string;

  @IsNotEmpty({ message: 'Start date is required' })
  @IsDateString({}, { message: 'Invalid start date format' })
  start_date!: string;

  @IsNotEmpty({ message: 'End date is required' })
  @IsDateString({}, { message: 'Invalid end date format' })
  end_date!: string;

  @IsOptional()
  @IsString()
  reason?: string;
}
