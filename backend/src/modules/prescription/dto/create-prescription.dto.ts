import { ArrayMinSize, IsArray, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class PrescriptionItemDto {
  @IsNotEmpty()
  @IsString()
  medication_name!: string;

  @IsOptional()
  @IsUUID('4')
  medication_id?: string; // optional tenant medication-catalog reference (free-text fields stay for non-catalog items)

  @IsOptional()
  @IsString()
  active_ingredient?: string;

  @IsNotEmpty()
  @IsString()
  dosage!: string;

  @IsNotEmpty()
  @IsString()
  frequency!: string;

  @IsNotEmpty()
  @IsInt()
  @Min(1)
  duration_days!: number;

  @IsOptional()
  @IsString()
  instructions?: string;
}

export class CreatePrescriptionDto {
  @IsNotEmpty()
  @IsUUID('4')
  patient_id!: string;

  @IsOptional()
  @IsUUID('4')
  soap_note_id?: string;

  @IsNotEmpty()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PrescriptionItemDto)
  items!: PrescriptionItemDto[];
}
