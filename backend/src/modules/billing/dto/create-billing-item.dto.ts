import { IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateBillingItemDto {
  @IsNotEmpty() @IsString() name!: string;
  @IsOptional() @IsString() code?: string;
  @IsNotEmpty() @IsNumber() @Min(0) unit_price!: number;
}

export class UpdateBillingItemDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() code?: string;
  @IsOptional() @IsNumber() @Min(0) unit_price?: number;
  @IsOptional() isActive?: boolean;
}
