import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreatePlanDto {
  @IsNotEmpty()
  @IsString()
  name!: string;

  @IsNotEmpty()
  @IsString()
  display_name_sq!: string;

  @IsNotEmpty()
  @IsString()
  display_name_en!: string;

  @IsOptional()
  @IsInt()
  price_monthly?: number;

  @IsOptional()
  @IsInt()
  price_yearly?: number;

  @IsOptional()
  @IsInt()
  max_users?: number;

  @IsOptional()
  @IsInt()
  max_patients?: number;

  @IsOptional()
  @IsInt()
  max_storage_mb?: number;

  @IsOptional()
  features?: any;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @IsOptional()
  @IsInt()
  sort_order?: number;
}

export class UpdatePlanDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  display_name_sq?: string;

  @IsOptional()
  @IsString()
  display_name_en?: string;

  @IsOptional()
  @IsInt()
  price_monthly?: number;

  @IsOptional()
  @IsInt()
  price_yearly?: number;

  @IsOptional()
  @IsInt()
  max_users?: number;

  @IsOptional()
  @IsInt()
  max_patients?: number;

  @IsOptional()
  @IsInt()
  max_storage_mb?: number;

  @IsOptional()
  features?: any;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @IsOptional()
  @IsInt()
  sort_order?: number;
}
