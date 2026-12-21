import { IsOptional, IsString, MaxLength } from 'class-validator';

export class RefundInvoiceDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
