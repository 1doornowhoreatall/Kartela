import { Injectable, Logger, NotFoundException, HttpException, HttpStatus } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateNotificationDto } from './dto/create-notification.dto.js';
import { NotificationPreferencesDto } from './dto/notification-preferences.dto.js';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(private readonly prisma: PrismaService) {}

  // Map notification type → preference key on User
  private readonly TYPE_TO_PREF: Record<string, keyof NotificationPreferencesDto> = {
    APPOINTMENT_REMINDER: 'notify_appointments',
    APPOINTMENT_CANCELLED: 'notify_appointments',
    APPOINTMENT_BOOKED: 'notify_appointments',
    PRESCRIPTION_READY: 'notify_prescriptions',
    LAB_RESULT_READY: 'notify_lab_results',
    LAB_ORDER_COMPLETED: 'notify_lab_results',
    IMAGING_RESULT_READY: 'notify_imaging',
    IMAGING_ORDER_COMPLETED: 'notify_imaging',
    INVOICE_GENERATED: 'notify_billing',
    PAYMENT_RECEIVED: 'notify_billing',
    INVENTORY_LOW_STOCK: 'notify_inventory',
    INVENTORY_ALERT: 'notify_inventory',
    NEW_MESSAGE: 'notify_messages',
  };

  /** Check if a user wants to receive this notification type */
  private async shouldNotify(userId: string, type: string): Promise<boolean> {
    const prefKey = this.TYPE_TO_PREF[type];
    if (!prefKey) return true; // Unknown types are shown by default

    const user = await this.prisma.client.user.findUnique({
      where: { id: userId },
      select: { [prefKey]: true } as any,
    });
    return (user as any)?.[prefKey] ?? true;
  }

  async create(tenantId: string, dto: CreateNotificationDto) {
    // Respect user preferences — skip if they turned this type off
    const allowed = await this.shouldNotify(dto.user_id, dto.type);
    if (!allowed) {
      this.logger.log(`Skipping notification for user ${dto.user_id} — type ${dto.type} disabled`);
      return null;
    }

    try {
      this.logger.log(`Creating notification for user ${dto.user_id} in tenant ${tenantId}`);
      const notification = await this.prisma.client.notification.create({
        data: {
          tenant_id: tenantId,
          user_id: dto.user_id,
          type: dto.type,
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

      // Fetch user preferences to filter notification types
      const user = await this.prisma.client.user.findUnique({
        where: { id: userId },
        select: {
          email_notifications: true,
          push_notifications: true,
          sms_notifications: true,
          notify_appointments: true,
          notify_prescriptions: true,
          notify_lab_results: true,
          notify_imaging: true,
          notify_billing: true,
          notify_inventory: true,
          notify_messages: true,
        },
      });

      const prefs = user ?? {
        email_notifications: true, push_notifications: true, sms_notifications: true,
        notify_appointments: true, notify_prescriptions: true, notify_lab_results: true,
        notify_imaging: true, notify_billing: true, notify_inventory: true, notify_messages: true,
      };

      // Build list of allowed types based on preferences
      const allowedTypes: string[] = [];
      if (prefs.notify_appointments) allowedTypes.push('APPOINTMENT_REMINDER', 'APPOINTMENT_CANCELLED', 'APPOINTMENT_BOOKED');
      if (prefs.notify_prescriptions) allowedTypes.push('PRESCRIPTION_READY');
      if (prefs.notify_lab_results) allowedTypes.push('LAB_RESULT_READY', 'LAB_ORDER_COMPLETED');
      if (prefs.notify_imaging) allowedTypes.push('IMAGING_RESULT_READY', 'IMAGING_ORDER_COMPLETED');
      if (prefs.notify_billing) allowedTypes.push('INVOICE_GENERATED', 'PAYMENT_RECEIVED');
      if (prefs.notify_inventory) allowedTypes.push('INVENTORY_LOW_STOCK', 'INVENTORY_ALERT');
      if (prefs.notify_messages) allowedTypes.push('NEW_MESSAGE');
      // SYSTEM notifications are always shown
      allowedTypes.push('SYSTEM', 'GENERAL');

      const whereClause: any = {
        tenant_id: tenantId,
        user_id: userId,
        type: { in: allowedTypes },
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
        meta: { page: p, limit: l, total, totalPages: Math.ceil(total / l) },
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
      if (!notification) throw new NotFoundException(`Notification ${notificationId} not found`);

      await this.prisma.client.notification.updateMany({
        where: { id: notificationId, tenant_id: tenantId },
        data: { is_read: true },
      });
      return this.prisma.client.notification.findFirst({ where: { id: notificationId, tenant_id: tenantId } });
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error('Failed to mark notification as read', error);
      throw new HttpException('Failed to mark notification as read', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  async markAllAsRead(tenantId: string, userId: string) {
    try {
      const result = await this.prisma.client.notification.updateMany({
        where: { tenant_id: tenantId, user_id: userId, is_read: false },
        data: { is_read: true },
      });
      return { updated: result.count };
    } catch (error) {
      this.logger.error('Failed to mark all as read', error);
      throw new HttpException('Failed to mark all as read', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  async getUnreadCount(tenantId: string, userId: string) {
    try {
      const user = await this.prisma.client.user.findUnique({
        where: { id: userId },
        select: {
          notify_appointments: true, notify_prescriptions: true, notify_lab_results: true,
          notify_imaging: true, notify_billing: true, notify_inventory: true, notify_messages: true,
        },
      });

      const allowedTypes: string[] = [];
      if (user?.notify_appointments ?? true) allowedTypes.push('APPOINTMENT_REMINDER', 'APPOINTMENT_CANCELLED', 'APPOINTMENT_BOOKED');
      if (user?.notify_prescriptions ?? true) allowedTypes.push('PRESCRIPTION_READY');
      if (user?.notify_lab_results ?? true) allowedTypes.push('LAB_RESULT_READY', 'LAB_ORDER_COMPLETED');
      if (user?.notify_imaging ?? true) allowedTypes.push('IMAGING_RESULT_READY', 'IMAGING_ORDER_COMPLETED');
      if (user?.notify_billing ?? true) allowedTypes.push('INVOICE_GENERATED', 'PAYMENT_RECEIVED');
      if (user?.notify_inventory ?? true) allowedTypes.push('INVENTORY_LOW_STOCK', 'INVENTORY_ALERT');
      if (user?.notify_messages ?? true) allowedTypes.push('NEW_MESSAGE');
      allowedTypes.push('SYSTEM', 'GENERAL');

      const count = await this.prisma.client.notification.count({
        where: { tenant_id: tenantId, user_id: userId, is_read: false, type: { in: allowedTypes } },
      });
      return { count };
    } catch (error) {
      this.logger.error('Failed to get unread count', error);
      throw new HttpException('Failed to get unread count', HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  // --- User preference methods ---

  async getPreferences(userId: string) {
    const user = await this.prisma.client.user.findUnique({
      where: { id: userId },
      select: {
        email_notifications: true,
        push_notifications: true,
        sms_notifications: true,
        notify_appointments: true,
        notify_prescriptions: true,
        notify_lab_results: true,
        notify_imaging: true,
        notify_billing: true,
        notify_inventory: true,
        notify_messages: true,
      },
    });
    if (!user) throw new NotFoundException(`User ${userId} not found`);
    return user;
  }

  async updatePreferences(userId: string, dto: NotificationPreferencesDto) {
    const user = await this.prisma.client.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException(`User ${userId} not found`);

    const updated = await this.prisma.client.user.update({
      where: { id: userId },
      data: {
        ...(dto.email_notifications !== undefined && { email_notifications: dto.email_notifications }),
        ...(dto.push_notifications !== undefined && { push_notifications: dto.push_notifications }),
        ...(dto.sms_notifications !== undefined && { sms_notifications: dto.sms_notifications }),
        ...(dto.notify_appointments !== undefined && { notify_appointments: dto.notify_appointments }),
        ...(dto.notify_prescriptions !== undefined && { notify_prescriptions: dto.notify_prescriptions }),
        ...(dto.notify_lab_results !== undefined && { notify_lab_results: dto.notify_lab_results }),
        ...(dto.notify_imaging !== undefined && { notify_imaging: dto.notify_imaging }),
        ...(dto.notify_billing !== undefined && { notify_billing: dto.notify_billing }),
        ...(dto.notify_inventory !== undefined && { notify_inventory: dto.notify_inventory }),
        ...(dto.notify_messages !== undefined && { notify_messages: dto.notify_messages }),
      },
      select: {
        email_notifications: true, push_notifications: true, sms_notifications: true,
        notify_appointments: true, notify_prescriptions: true, notify_lab_results: true,
        notify_imaging: true, notify_billing: true, notify_inventory: true, notify_messages: true,
      },
    });
    return updated;
  }
}
