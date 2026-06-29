import { IsNotEmpty, IsString, IsOptional, IsIn } from 'class-validator';

export class CreateLabResultDto {
  @IsNotEmpty({ message: 'Test name is required' })
  @IsString()
  test_name!: string;

  @IsNotEmpty({ message: 'Test value is required' })
  @IsString()
  value!: string;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @IsString()
  reference_range?: string;

  @IsOptional()
  @IsIn(['I ulët', 'Normal', 'I lartë'])
  vleresim?: string;

  @IsOptional()
  @IsString()
  pdf_url?: string;
}
