import { IsEnum, IsOptional, IsString } from 'class-validator';

export class ShareInvoiceDto {
  @IsEnum(['PDF', 'EMAIL', 'SMS', 'LINK'])
  method!: 'PDF' | 'EMAIL' | 'SMS' | 'LINK';

  @IsOptional() @IsString() recipient?: string; // email or phone
}
