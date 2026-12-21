import { IsIn, IsOptional } from 'class-validator';

/**
 * Query for the read-only patient medication history timeline (cycle 8).
 * status optionally narrows the timeline to one prescription status; by default
 * every prescription is returned with its status flagged.
 */
export class QueryMedicationHistoryDto {
  @IsOptional()
  @IsIn(['DRAFT', 'FINALIZED', 'CANCELLED'])
  status?: 'DRAFT' | 'FINALIZED' | 'CANCELLED';
}
