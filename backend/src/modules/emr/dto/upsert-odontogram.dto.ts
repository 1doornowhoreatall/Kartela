import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ODONTOGRAM_CONDITIONS, ODONTOGRAM_PROCEDURES } from '../odontogram.constants.js';

/**
 * Body for PUT /emr/odontogram/:patientId/:toothNumber — records or updates the
 * CURRENT condition of one tooth (upsert; the chart keeps one row per tooth).
 * The tooth number itself travels in the URL path and is validated as FDI by
 * OdontogramService (400 on an invalid tooth).
 */
export class UpsertOdontogramDto {
  @IsIn([...ODONTOGRAM_CONDITIONS], {
    message: `condition must be one of: ${ODONTOGRAM_CONDITIONS.join(', ')}`,
  })
  condition!: string;

  @IsOptional()
  @IsIn([...ODONTOGRAM_PROCEDURES], {
    message: `procedure must be one of: ${ODONTOGRAM_PROCEDURES.join(', ')}`,
  })
  procedure?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'notes must not be empty when provided' })
  notes?: string;
}
