import { IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, MinLength } from 'class-validator';

export enum AdminCreatableRole {
  CLINIC_OWNER = 'CLINIC_OWNER',
  DOCTOR = 'DOCTOR',
  NURSE = 'NURSE',
  RECEPTIONIST = 'RECEPTIONIST',
  LABORATORY_STAFF = 'LABORATORY_STAFF',
  ACCOUNTANT = 'ACCOUNTANT',
}

export class CreateUserAdminDto {
  @IsNotEmpty({ message: 'Tenant ID is required' })
  @IsUUID('4', { message: 'Tenant ID must be a valid UUID' })
  tenant_id!: string;

  @IsNotEmpty({ message: 'Email is required' })
  @IsEmail({}, { message: 'Invalid email address' })
  email!: string;

  @IsNotEmpty({ message: 'First name is required' })
  @IsString()
  first_name!: string;

  @IsNotEmpty({ message: 'Last name is required' })
  @IsString()
  last_name!: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsNotEmpty({ message: 'Role is required' })
  @IsEnum(AdminCreatableRole, {
    message: 'Invalid role. Allowed roles: CLINIC_OWNER, DOCTOR, NURSE, RECEPTIONIST, LABORATORY_STAFF, ACCOUNTANT',
  })
  role!: AdminCreatableRole;

  @IsNotEmpty({ message: 'Password is required' })
  @MinLength(12, { message: 'Password must be at least 12 characters' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).+$/, {
    message: 'Password must include uppercase, lowercase, number, and symbol',
  })
  password!: string;
}
