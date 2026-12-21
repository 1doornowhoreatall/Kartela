import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateContactMessageDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  first_name!: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  last_name!: string;

  @IsNotEmpty()
  @IsEmail({}, { message: 'Invalid email address' })
  @MaxLength(254)
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  organization?: string;

  @IsOptional()
  @IsIn(['general', 'sales', 'demo', 'support', 'privacy'])
  inquiry_type?: string;

  @IsNotEmpty()
  @IsString()
  @MinLength(10, { message: 'Message is too short' })
  @MaxLength(5000)
  message!: string;
}
