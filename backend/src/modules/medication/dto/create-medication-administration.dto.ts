import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Payload for recording a medication dispensing / administration event (cycle 9).
 * A dispensing need NOT reference a prescription (e.g. over-the-counter supply); when it
 * does, the prescription must exist in the caller's tenant and belong to the given patient.
 * medication_name is denormalized on the row — the drug as dispensed, independent of
 * later catalog edits.
 */
export class CreateMedicationAdministrationDto {
  @IsNotEmpty({ message: 'Patient is required' })
  @IsUUID()
  patient_id!: string;

  @IsOptional()
  @IsUUID()
  prescription_id?: string;

  @IsOptional()
  @IsUUID()
  prescription_item_id?: string;

  @IsNotEmpty({ message: 'Medication name is required' })
  @IsString()
  @MaxLength(200)
  medication_name!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  quantity_dispensed?: number;

  @IsOptional() // e.g. tablet, capsule, syrup, injection
  @IsString()
  @MaxLength(100)
  dosage_form?: string;

  @IsOptional()
  @IsIn(['DISPENSED', 'PARTIALLY_DISPENSED', 'COMPLETED'])
  status?: 'DISPENSED' | 'PARTIALLY_DISPENSED' | 'COMPLETED';

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}
