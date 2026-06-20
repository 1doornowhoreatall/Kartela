import { IsString, IsNotEmpty, IsOptional, IsUUID } from 'class-validator';

export class CreateTelemedicineSessionDto {
  @IsUUID()
  @IsNotEmpty()
  appointment_id!: string;

  @IsString()
  @IsOptional()
  notes?: string;
}
