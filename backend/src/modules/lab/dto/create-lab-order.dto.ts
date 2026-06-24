import { ArrayMinSize, IsArray, IsNotEmpty, IsOptional, IsString, IsUUID, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class LabTestItemDto {
  @IsNotEmpty({ message: 'Test name is required' })
  @IsString()
  test_name!: string;
}

export class CreateLabOrderDto {
  @IsNotEmpty({ message: 'Patient ID is required' })
  @IsUUID('4', { message: 'Invalid patient ID format' })
  patient_id!: string;

  @IsOptional()
  @IsUUID('4', { message: 'Invalid doctor ID format' })
  doctor_id?: string;

  @IsOptional()
  @IsUUID('4', { message: 'Invalid appointment ID format' })
  appointment_id?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsNotEmpty({ message: 'At least one test must be requested' })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => LabTestItemDto)
  tests!: LabTestItemDto[];
}
