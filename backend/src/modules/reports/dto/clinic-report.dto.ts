import { IsOptional, IsString, IsIn } from 'class-validator';

export class ClinicReportQueryDto {
  @IsOptional()
  @IsString()
  @IsIn(['7d', '30d', '90d', '1y'])
  range?: string;
}
