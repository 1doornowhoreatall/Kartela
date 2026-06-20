import { IsBoolean, IsEnum, IsOptional, IsString, IsUUID, Matches, MinLength } from 'class-validator';
import { AdminCreatableRole } from './create-user-admin.dto.js';

export class UpdateUserAdminDto {
  @IsOptional()
  @IsUUID('4', { message: 'Tenant ID must be a valid UUID' })
  tenant_id?: string;

  @IsOptional()
  @IsString()
  first_name?: string;

  @IsOptional()
  @IsString()
  last_name?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsEnum(AdminCreatableRole, {
    message: 'Invalid role. Allowed roles: CLINIC_OWNER, DOCTOR, NURSE, RECEPTIONIST, LABORATORY_STAFF, ACCOUNTANT',
  })
  role?: AdminCreatableRole;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @IsOptional()
  @MinLength(12, { message: 'Password must be at least 12 characters' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).+$/, {
    message: 'Password must include uppercase, lowercase, number, and symbol',
  })
  password?: string;
}
