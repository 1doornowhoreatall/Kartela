import { IsString, IsOptional, IsEmail, IsObject } from 'class-validator';

export class UpdateTenantDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  fiscal_code?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  preferred_paper?: string;

  @IsOptional()
  @IsObject()
  branding_config?: {
    primary_color?: string;
    secondary_color?: string;
    tagline?: string;
    footer_text?: string;
  };

  @IsOptional()
  @IsString()
  logo_data?: string;
}
