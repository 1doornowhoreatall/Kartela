import { IsBoolean, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class NotificationPreferencesDto {
  @ApiPropertyOptional({ description: 'Receive email notifications', default: true })
  @IsOptional()
  @IsBoolean()
  email_notifications?: boolean;

  @ApiPropertyOptional({ description: 'Receive push/web notifications', default: true })
  @IsOptional()
  @IsBoolean()
  push_notifications?: boolean;

  @ApiPropertyOptional({ description: 'Receive SMS notifications', default: false })
  @IsOptional()
  @IsBoolean()
  sms_notifications?: boolean;

  @ApiPropertyOptional({ description: 'Notify for new/updated appointments', default: true })
  @IsOptional()
  @IsBoolean()
  notify_appointments?: boolean;

  @ApiPropertyOptional({ description: 'Notify for new prescriptions', default: true })
  @IsOptional()
  @IsBoolean()
  notify_prescriptions?: boolean;

  @ApiPropertyOptional({ description: 'Notify for lab results', default: true })
  @IsOptional()
  @IsBoolean()
  notify_lab_results?: boolean;

  @ApiPropertyOptional({ description: 'Notify for imaging results', default: true })
  @IsOptional()
  @IsBoolean()
  notify_imaging?: boolean;

  @ApiPropertyOptional({ description: 'Notify for billing events', default: false })
  @IsOptional()
  @IsBoolean()
  notify_billing?: boolean;

  @ApiPropertyOptional({ description: 'Notify for inventory alerts', default: false })
  @IsOptional()
  @IsBoolean()
  notify_inventory?: boolean;

  @ApiPropertyOptional({ description: 'Notify for new messages', default: true })
  @IsOptional()
  @IsBoolean()
  notify_messages?: boolean;
}
