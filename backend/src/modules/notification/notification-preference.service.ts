import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotificationChannel } from '@prisma/client';

export interface NotificationPreferenceData {
  channel: NotificationChannel;
  enabled: boolean;
  appointment_reminder: boolean;
  lab_results: boolean;
  prescriptions: boolean;
  billing: boolean;
  system: boolean;
}

@Injectable()
export class NotificationPreferenceService {
  constructor(private readonly prisma: PrismaService) {}

  async getOrCreate(tenantId: string, userId: string): Promise<NotificationPreferenceData> {
    let pref = await this.prisma.client.notificationPreference.findUnique({
      where: { user_id: userId },
    });

    if (!pref) {
      pref = await this.prisma.client.notificationPreference.create({
        data: {
          tenant_id: tenantId,
          user_id: userId,
          channel: NotificationChannel.IN_APP,
          enabled: true,
          appointment_reminder: true,
          lab_results: true,
          prescriptions: true,
          billing: true,
          system: true,
        },
      });
    }

    return {
      channel: pref.channel,
      enabled: pref.enabled,
      appointment_reminder: pref.appointment_reminder,
      lab_results: pref.lab_results,
      prescriptions: pref.prescriptions,
      billing: pref.billing,
      system: pref.system,
    };
  }

  async upsert(tenantId: string, userId: string, data: Partial<NotificationPreferenceData>) {
    return this.prisma.client.notificationPreference.upsert({
      where: { user_id: userId },
      create: {
        tenant_id: tenantId,
        user_id: userId,
        channel: data.channel ?? NotificationChannel.IN_APP,
        enabled: data.enabled ?? true,
        appointment_reminder: data.appointment_reminder ?? true,
        lab_results: data.lab_results ?? true,
        prescriptions: data.prescriptions ?? true,
        billing: data.billing ?? true,
        system: data.system ?? true,
      },
      update: {
        channel: data.channel,
        enabled: data.enabled,
        appointment_reminder: data.appointment_reminder,
        lab_results: data.lab_results,
        prescriptions: data.prescriptions,
        billing: data.billing,
        system: data.system,
      },
    });
  }
}
