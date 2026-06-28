import { IsArray, IsOptional, IsString, ArrayNotEmpty } from 'class-validator';

export class SendRecallReminderDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  patient_ids!: string[];

  @IsOptional()
  @IsString()
  channel?: 'IN_APP' | 'SMS' | 'BOTH';
}
