import { Injectable, Logger, NotFoundException, HttpException, HttpStatus } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateNotificationDto } from './dto/create-notification.dto.js';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, dto: CreateNotificationDto) {
    try {
      this.logger.log(`Creating notification for user ${dto.user_id} in tenant ${tenantId}`);

      const notification = await this.prisma.client.notification.create({
        data: {
          tenant_id: tenantId,
          user_id: dto.user_id,
          type: dto.type,
          channel: dto.channel,
          title: dto.title,
          message: dto.message,
          metadata: dto.metadata ?? undefined,
        },
      });

      this.logger.log(`Notification created: ${notification.id}`);
      return notification;
    } catch (error) {
      this.logger.error('Failed to create notification', error);
      throw new HttpException('Failed to create notification', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  async findAll(tenantId: string, userId: string, unreadOnly?: boolean, page?: number, limit?: number) {
    try {
      const p = page || 1;
      const l = limit || 50;
      const skip = (p - 1) * l;

      const whereClause: any = {
        tenant_id: tenantId,
        user_id: userId,
      };

      if (unreadOnly) {
        whereClause.is_read = false;
      }

      const [data, total] = await Promise.all([
        this.prisma.client.notification.findMany({
          where: whereClause,
          orderBy: { created_at: 'desc' },
          skip,
          take: l,
        }),
        this.prisma.client.notification.count({ where: whereClause }),
      ]);

      return {
        data,
        meta: {
          page: p,
          limit: l,
          total,
          totalPages: Math.ceil(total / l),
        },
      };
    } catch (error) {
      this.logger.error('Failed to fetch notifications', error);
      throw new HttpException('Failed to retrieve notifications', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  async markAsRead(tenantId: string, notificationId: string) {
    try {
      const notification = await this.prisma.client.notification.findFirst({
        where: { id: notificationId, tenant_id: tenantId },
      });

      if (!notification) {
        throw new NotFoundException(`Notification with ID ${notificationId} not found`);
      }

      await this.prisma.client.notification.updateMany({
        where: { id: notificationId, tenant_id: tenantId },
        data: { is_read: true },
      });

      return this.prisma.client.notification.findFirst({
        where: { id: notificationId, tenant_id: tenantId },
      });
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error('Failed to mark notification as read', error);
      throw new HttpException('Failed to mark notification as read', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  async markAllAsRead(tenantId: string, userId: string) {
    try {
      this.logger.log(`Marking all notifications as read for user ${userId} in tenant ${tenantId}`);

      const result = await this.prisma.client.notification.updateMany({
        where: {
          tenant_id: tenantId,
          user_id: userId,
          is_read: false,
        },
        data: { is_read: true },
      });

      return { updated: result.count };
    } catch (error) {
      this.logger.error('Failed to mark all notifications as read', error);
      throw new HttpException('Failed to mark all notifications as read', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  async getUnreadCount(tenantId: string, userId: string) {
    try {
      const count = await this.prisma.client.notification.count({
        where: {
          tenant_id: tenantId,
          user_id: userId,
          is_read: false,
        },
      });

      return { count };
    } catch (error) {
      this.logger.error('Failed to get unread count', error);
      throw new HttpException('Failed to get unread count', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
}
