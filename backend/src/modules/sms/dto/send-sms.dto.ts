import { IsString, IsNotEmpty, Matches } from 'class-validator';

export class SendSmsDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^\+[1-9]\d{6,14}$/, { message: 'Phone must be in E.164 format (e.g., +355691234567)' })
  phone!: string;

  @IsString()
  @IsNotEmpty()
  message!: string;
}
