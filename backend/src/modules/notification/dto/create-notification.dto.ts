import { IsNotEmpty, IsString, IsOptional, IsObject, IsUUID, IsEnum } from 'class-validator';
import { NotificationType } from '@prisma/client';

export class CreateNotificationDto {
  @IsNotEmpty({ message: 'User ID is required' })
  @IsUUID()
  user_id!: string;

  @IsNotEmpty({ message: 'Notification type is required' })
  @IsEnum(NotificationType)
  type!: NotificationType;

  @IsNotEmpty({ message: 'Title is required' })
  @IsString()
  title!: string;

  @IsNotEmpty({ message: 'Message is required' })
  @IsString()
  message!: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}
