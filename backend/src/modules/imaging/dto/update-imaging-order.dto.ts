import { IsOptional, IsString, IsIn } from 'class-validator';

export const IMAGING_STATUSES = ['ORDERED', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const;

export class UpdateImagingOrderDto {
  @IsIn(IMAGING_STATUSES, { message: 'Invalid imaging status' })
  @IsOptional()
  status?: string;

  @IsString()
  @IsOptional()
  pacs_study_uid?: string;

  @IsString()
  @IsOptional()
  pacs_url?: string;

  @IsString()
  @IsOptional()
  notes?: string;
}
