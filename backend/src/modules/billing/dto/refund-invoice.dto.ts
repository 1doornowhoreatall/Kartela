import { IsNumber, IsOptional, IsPositive, IsString, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';

export class RefundInvoiceDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  /**
   * Optional PARTIAL refund amount (positive number). Cycle 6.
   *
   * Omitted => FULL refund of the invoice's refundable balance (the invoice
   *   transitions to its CANCELLED terminal state — cycle-5 behavior).
   * Provided:
   *   - amount <  refundable balance => PARTIAL refund; the invoice keeps its
   *     current status (PAID) and the ledger nets the refund against the total,
   *     reducing the outstanding amount (balances/aging already subtract payments).
   *   - amount >= refundable balance => treated as a FULL refund (CANCELLED).
   *   - amount >  refundable balance => rejected by the service (400).
   * The service re-validates positivity and the refundable-balance cap so
   * non-HTTP callers are equally protected.
   */
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  amount?: number;
}
