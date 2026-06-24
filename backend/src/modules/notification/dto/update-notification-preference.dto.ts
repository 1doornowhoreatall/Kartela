import { IsOptional, IsBoolean, IsEnum } from 'class-validator';
import { NotificationChannel } from '@prisma/client';

export class UpdateNotificationPreferenceDto {
  @IsOptional()
  @IsEnum(NotificationChannel)
  channel?: NotificationChannel;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsBoolean()
  appointment_reminder?: boolean;

  @IsOptional()
  @IsBoolean()
  lab_results?: boolean;

  @IsOptional()
  @IsBoolean()
  prescriptions?: boolean;

  @IsOptional()
  @IsBoolean()
  billing?: boolean;

  @IsOptional()
  @IsBoolean()
  system?: boolean;
}
