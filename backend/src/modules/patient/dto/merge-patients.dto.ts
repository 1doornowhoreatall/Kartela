import { IsUUID, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Request body for POST /patients/merge.
 *
 * Merges the SOURCE (duplicate) patient record INTO the TARGET (correct) record:
 * every clinical/billing relation attached to the source is re-pointed to the target,
 * the source is marked retired via merged_into_patient_id, and an audit entry
 * MERGE_PATIENT is written. The source record is never deleted.
 */
export class MergePatientsDto {
  @IsUUID(undefined, { message: 'source_patient_id must be a valid UUID' })
  source_patient_id!: string;

  @IsUUID(undefined, { message: 'target_patient_id must be a valid UUID' })
  target_patient_id!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}
