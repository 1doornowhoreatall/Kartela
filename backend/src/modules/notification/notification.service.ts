import { Injectable, Logger, NotFoundException, HttpException, HttpStatus } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateNotificationDto } from './dto/create-notification.dto.js';

// Map notification types to preference fields
const TYPE_PREFERENCE_MAP: Record<string, string> = {
  APPOINTMENT_REMINDER: 'appointment_reminders',
  LAB_RESULT: 'lab_results',
  PRESCRIPTION_READY: 'prescription_updates',
  BILLING_ALERT: 'billing_alerts',
  SYSTEM: 'system_announcements',
};

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Check user's notification preferences before sending.
   * Returns true if the notification should be sent (in-app), false if suppressed.
   * If no preference record exists, defaults to enabled (in-app only).
   *
   * IMPORTANT: Uses runWithoutRls to avoid "Transaction already closed" errors
   * when called from inside a billing/transaction context.
   */
  private async shouldSendInApp(tenantId: string, userId: string, type: string): Promise<boolean> {
    const pref = await this.prisma.runWithoutRls(async (tx) => {
      return tx.notificationPreference.findUnique({
        where: { user_id: userId },
      });
    });

    if (!pref) return true; // Default: allow if no preference set yet
    if (!pref.enabled) return false;
    if (!pref.in_app) return false;

    const prefField = TYPE_PREFERENCE_MAP[type];
    if (prefField && !pref[prefField as keyof typeof pref]) return false;

    return true;
  }

  /**
   * Check if a specific channel (email/sms) is enabled for this user.
   */
  async shouldSendChannel(tenantId: string, userId: string, channel: 'email' | 'sms', type: string): Promise<boolean> {
    const pref = await this.prisma.runWithoutRls(async (tx) => {
      return tx.notificationPreference.findUnique({
        where: { user_id: userId },
      });
    });

    if (!pref) return channel === 'email'; // Default: email only
    if (!pref.enabled) return false;

    const channelEnabled = channel === 'email' ? pref.email : pref.sms;
    if (!channelEnabled) return false;

    const prefField = TYPE_PREFERENCE_MAP[type];
    if (prefField && !pref[prefField as keyof typeof pref]) return false;

    return true;
  }

  async create(tenantId: string, dto: CreateNotificationDto) {
    try {
      // Check user preferences before creating (outside RLS transaction to avoid context errors)
      const shouldSend = await this.shouldSendInApp(tenantId, dto.user_id, dto.type);
      if (!shouldSend) {
        this.logger.log(`Notification suppressed by user preference: user=${dto.user_id}, type=${dto.type}`);
        return null; // User has disabled this notification type
      }

      this.logger.log(`Creating notification for user ${dto.user_id} in tenant ${tenantId}`);

      // Use a fresh transaction: create() is called fire-and-forget after the
      // request's TenantInterceptor transaction has committed (or from cron,
      // where there is no tenant context at all). `prisma.client` there points
      // at a closed transaction / throws in production.
      const notification = await this.prisma.runWithoutRls((tx) =>
        tx.notification.create({
          data: {
            tenant_id: tenantId,
            user_id: dto.user_id,
            type: dto.type,
            title: dto.title,
            message: dto.message,
            metadata: dto.metadata ?? undefined,
          },
        }),
      );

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

  async markAsRead(tenantId: string, notificationId: string, userId?: string) {
    try {
      const ownerFilter: any = userId ? { user_id: userId } : {};
      const notification = await this.prisma.client.notification.findFirst({
        where: { id: notificationId, tenant_id: tenantId, ...ownerFilter },
      });

      if (!notification) {
        throw new NotFoundException(`Notification with ID ${notificationId} not found`);
      }

      await this.prisma.client.notification.updateMany({
        where: { id: notificationId, tenant_id: tenantId, ...ownerFilter },
        data: { is_read: true },
      });

      return this.prisma.client.notification.findFirst({
        where: { id: notificationId, tenant_id: tenantId, ...ownerFilter },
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
