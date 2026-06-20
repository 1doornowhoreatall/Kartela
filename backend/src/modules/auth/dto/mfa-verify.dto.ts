import { IsNotEmpty, IsString, Length } from 'class-validator';

export class MfaVerifyDto {
  @IsNotEmpty({ message: 'MFA temporary token is required' })
  @IsString()
  temp_token!: string;

  @IsNotEmpty({ message: 'TOTP code is required' })
  @IsString()
  @Length(6, 12, { message: 'TOTP code must be 6-12 characters' })
  code!: string;
}
