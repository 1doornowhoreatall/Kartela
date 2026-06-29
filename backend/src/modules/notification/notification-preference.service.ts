import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class NotificationPreferenceService {
  constructor(private readonly prisma: PrismaService) {}

  async getPreferences(tenantId: string, userId: string) {
    let pref = await this.prisma.client.notificationPreference.findUnique({
      where: { user_id: userId },
    });
    if (!pref) {
      pref = await this.prisma.client.notificationPreference.create({
        data: {
          tenant_id: tenantId,
          user_id: userId,
        },
      });
    }
    return pref;
  }

  async updatePreferences(tenantId: string, userId: string, data: {
    enabled?: boolean;
    in_app?: boolean;
    email?: boolean;
    sms?: boolean;
    appointment_reminders?: boolean;
    lab_results?: boolean;
    prescription_updates?: boolean;
    billing_alerts?: boolean;
    system_announcements?: boolean;
  }) {
    return this.prisma.client.notificationPreference.upsert({
      where: { user_id: userId },
      create: {
        tenant_id: tenantId,
        user_id: userId,
        ...data,
      },
      update: data,
    });
  }
}
