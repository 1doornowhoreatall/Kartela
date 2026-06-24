import { IsOptional, IsString, MinLength, IsDateString } from 'class-validator';
import { BlockType } from './create-time-off.dto.js';

export class UpdateTimeOffDto {
  @IsOptional()
  @IsString()
  block_type?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  title?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Invalid start date format' })
  start_date?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Invalid end date format' })
  end_date?: string;

  @IsOptional()
  @IsString()
  reason?: string;
}
