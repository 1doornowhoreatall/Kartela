import { IsOptional, IsUUID } from 'class-validator';
import { PaginationDto } from '../../../common/dto/pagination.dto.js';

/**
 * List query for medication dispensing records (tenant-scoped, paginated).
 * patient_id optionally narrows the list to one patient.
 */
export class QueryMedicationAdministrationsDto extends PaginationDto {
  @IsOptional()
  @IsUUID()
  patient_id?: string;

  @IsOptional()
  @IsUUID()
  dispensed_by?: string;
}
