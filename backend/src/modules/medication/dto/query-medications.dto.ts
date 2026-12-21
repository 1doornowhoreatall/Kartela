import { IsOptional, IsString } from 'class-validator';
import { PaginationDto } from '../../../common/dto/pagination.dto.js';

/**
 * List/search query for the medication catalog.
 * include_inactive arrives as a query-string ('true'/'false') — same convention as
 * the notification controller's unread filter; the controller converts it.
 */
export class QueryMedicationsDto extends PaginationDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  include_inactive?: string;
}
