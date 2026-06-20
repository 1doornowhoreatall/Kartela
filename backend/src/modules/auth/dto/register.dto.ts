import { IsBoolean, IsEmail, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, MinLength } from 'class-validator';

export class RegisterDto {
  @IsNotEmpty({ message: 'Clinic name is required' })
  @IsString()
  clinic_name!: string;

  @IsOptional()
  @IsString()
  fiscal_code?: string; // NIPT

  @IsEmail({}, { message: 'Invalid owner email address' })
  @IsNotEmpty({ message: 'Owner email is required' })
  email!: string;

  @IsNotEmpty({ message: 'Password is required' })
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).+$/, {
    message: 'Password must include uppercase, lowercase, number, and symbol',
  })
  password!: string;

  @IsNotEmpty({ message: 'First name is required' })
  @IsString()
  first_name!: string;

  @IsNotEmpty({ message: 'Last name is required' })
  @IsString()
  last_name!: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsNotEmpty({ message: 'You must accept the terms and conditions' })
  @IsBoolean()
  accept_terms!: boolean;

  @IsOptional()
  @IsUUID()
  plan_id?: string;

  @IsOptional()
  @IsString()
  interval?: string;
}
