import { IsBoolean, IsEnum, IsInt, IsNotEmpty, IsObject, IsOptional, IsString } from 'class-validator';
import { SubscriptionPlan } from '@prisma/client';

export class CreatePlanDto {
  @IsNotEmpty()
  @IsEnum(SubscriptionPlan, { message: 'Plan name must be one of FREE, BASIC, PREMIUM, ENTERPRISE, PRO' })
  name!: SubscriptionPlan;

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
  @IsObject()
  features?: Record<string, boolean>;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @IsOptional()
  @IsInt()
  sort_order?: number;
}

export class UpdatePlanDto {
  @IsOptional()
  @IsEnum(SubscriptionPlan, { message: 'Plan name must be one of FREE, BASIC, PREMIUM, ENTERPRISE, PRO' })
  name?: SubscriptionPlan;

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
  @IsObject()
  features?: Record<string, boolean>;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @IsOptional()
  @IsInt()
  sort_order?: number;
}
