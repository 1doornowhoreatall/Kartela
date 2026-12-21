import { IsNotEmpty, IsObject, IsString } from 'class-validator';

/**
 * Body for POST /emr/soap/:id/amendments.
 *
 * `reason` is mandatory (clinical governance). `changes` is a free-form JSON
 * payload following the PrescriptionAudit convention `{ field: { old, new } }`.
 * When `changes.diagnoses` is an array of { icd10_code, description, severity? },
 * each entry is inserted as a NEW diagnosis row — existing diagnosis rows are
 * never deleted or mutated, preserving clinical history.
 */
export class AmendSoapDto {
  @IsNotEmpty({ message: 'Amendment reason is required' })
  @IsString()
  reason!: string;

  @IsObject({ message: 'changes must be a JSON object' })
  changes!: Record<string, any>;
}
