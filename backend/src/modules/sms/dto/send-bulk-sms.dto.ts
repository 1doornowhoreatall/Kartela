import { IsArray, IsString, IsNotEmpty, Matches, ArrayMinSize, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class SmsRecipient {
  @IsString()
  @IsNotEmpty()
  @Matches(/^\+[1-9]\d{6,14}$/)
  phone!: string;

  @IsString()
  @IsNotEmpty()
  message!: string;
}

export class SendBulkSmsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SmsRecipient)
  recipients!: SmsRecipient[];
}
