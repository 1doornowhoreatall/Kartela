import { Injectable } from '@nestjs/common';
import { InvoiceStatus, LabOrderStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async dashboard(tenantId: string, user: { id: string; role: UserRole; patient_id?: string | null }) {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(todayStart);
    todayEnd.setDate(todayEnd.getDate() + 1);

    const role = user.role;
    const userId = user.id;

    // 1. SUPER_ADMIN or CLINIC_OWNER (Full access)
    if (role === UserRole.CLINIC_OWNER || role === UserRole.SUPER_ADMIN) {
      const [
        activePatients,
        appointmentsToday,
        completedAppointmentsToday,
        openInvoices,
        pendingLabs,
        recentAppointments,
        recentActivity,
      ] = await Promise.all([
        this.prisma.client.patient.count({ where: { tenant_id: tenantId } }),
        this.prisma.client.appointment.count({
          where: { tenant_id: tenantId, scheduled_at: { gte: todayStart, lt: todayEnd } },
        }),
        this.prisma.client.appointment.count({
          where: { tenant_id: tenantId, status: 'COMPLETED', scheduled_at: { gte: todayStart, lt: todayEnd } },
        }),
        this.prisma.client.invoice.findMany({
          where: { tenant_id: tenantId, status: { in: [InvoiceStatus.DRAFT, InvoiceStatus.ISSUED, InvoiceStatus.OVERDUE] } },
          select: { grand_total: true },
        }),
        this.prisma.client.labOrder.count({
          where: { tenant_id: tenantId, status: { in: [LabOrderStatus.ORDERED, LabOrderStatus.SAMPLE_COLLECTED, LabOrderStatus.PROCESSING] } },
        }),
        this.prisma.client.appointment.findMany({
          where: { tenant_id: tenantId, scheduled_at: { gte: todayStart, lt: todayEnd } },
          include: {
            patient: { select: { id: true, full_name: true } },
            doctor: { select: { first_name: true, last_name: true } },
          },
          orderBy: { scheduled_at: 'asc' },
          take: 20,
        }),
        this.prisma.client.auditLog.findMany({
          where: { tenant_id: tenantId },
          orderBy: { created_at: 'desc' },
          take: 8,
          select: {
            id: true,
            action: true,
            target_table: true,
            created_at: true,
            user: { select: { first_name: true, last_name: true } },
          },
        }),
      ]);

      return {
        role,
        active_patients: activePatients,
        appointments_today: appointmentsToday,
        completed_appointments_today: completedAppointmentsToday,
        open_invoices_amount: openInvoices.reduce((sum, invoice) => sum + Number(invoice.grand_total), 0),
        pending_labs: pendingLabs,
        today_appointments: recentAppointments,
        recent_activity: recentActivity.map((entry) => ({
          id: entry.id,
          action: entry.action,
          target_table: entry.target_table,
          created_at: entry.created_at,
          user_name: [entry.user?.first_name, entry.user?.last_name].filter(Boolean).join(' ') || null,
        })),
      };
    }

    // 2. DOCTOR
    if (role === UserRole.DOCTOR) {
      const [
        appointmentsToday,
        completedAppointmentsToday,
        myPatientsCount,
        pendingSoapNotesCount,
        prescriptionsCount,
        todayAppointments,
        recentActivity,
      ] = await Promise.all([
        this.prisma.client.appointment.count({
          where: { tenant_id: tenantId, doctor_id: userId, scheduled_at: { gte: todayStart, lt: todayEnd } },
        }),
        this.prisma.client.appointment.count({
          where: { tenant_id: tenantId, doctor_id: userId, status: 'COMPLETED', scheduled_at: { gte: todayStart, lt: todayEnd } },
        }),
        // Count of unique patients this doctor has appointments with
        this.prisma.client.appointment.groupBy({
          by: ['patient_id'],
          where: { tenant_id: tenantId, doctor_id: userId },
        }).then(groups => groups.length),
        // Pending SOAP notes: checked in or completed appointments with no SOAP note
        this.prisma.client.appointment.count({
          where: {
            tenant_id: tenantId,
            doctor_id: userId,
            status: { in: ['CHECKED_IN', 'IN_CONSULTATION', 'COMPLETED'] },
            soap_notes: { none: {} }
          }
        }),
        this.prisma.client.prescription.count({
          where: { tenant_id: tenantId, doctor_id: userId }
        }),
        this.prisma.client.appointment.findMany({
          where: { tenant_id: tenantId, doctor_id: userId, scheduled_at: { gte: todayStart, lt: todayEnd } },
          include: {
            patient: { select: { id: true, full_name: true } },
          },
          orderBy: { scheduled_at: 'asc' },
          take: 20,
        }),
        this.prisma.client.auditLog.findMany({
          where: { tenant_id: tenantId, user_id: userId },
          orderBy: { created_at: 'desc' },
          take: 8,
          select: {
            id: true,
            action: true,
            target_table: true,
            created_at: true,
          },
        }),
      ]);

      return {
        role,
        appointments_today: appointmentsToday,
        completed_appointments_today: completedAppointmentsToday,
        my_patients: myPatientsCount,
        pending_soap_notes: pendingSoapNotesCount,
        prescriptions_created: prescriptionsCount,
        today_appointments: todayAppointments,
        recent_activity: recentActivity.map((entry) => ({
          id: entry.id,
          action: entry.action,
          target_table: entry.target_table,
          created_at: entry.created_at,
          user_name: 'Me',
        })),
      };
    }

    // 3. NURSE
    if (role === UserRole.NURSE) {
      // Find appointments today with CHECKED_IN status to compute vitals pending count
      const checkedInAppointments = await this.prisma.client.appointment.findMany({
        where: {
          tenant_id: tenantId,
          status: 'CHECKED_IN',
          scheduled_at: { gte: todayStart, lt: todayEnd }
        },
        select: { patient_id: true }
      });
      
      const patientIds = checkedInAppointments.map(a => a.patient_id);
      let vitalsPendingCount = 0;
      if (patientIds.length > 0) {
        const patientVitalsToday = await this.prisma.client.vitalSign.findMany({
          where: {
            tenant_id: tenantId,
            patient_id: { in: patientIds },
            recorded_at: { gte: todayStart, lt: todayEnd }
          },
          select: { patient_id: true }
        });
        const patientVitalsTodaySet = new Set(patientVitalsToday.map(v => v.patient_id));
        vitalsPendingCount = checkedInAppointments.filter(a => !patientVitalsTodaySet.has(a.patient_id)).length;
      }

      const [
        appointmentsToday,
        completedAppointmentsToday,
        patientQueue,
        todayAppointments,
        recentActivity,
      ] = await Promise.all([
        this.prisma.client.appointment.count({
          where: { tenant_id: tenantId, scheduled_at: { gte: todayStart, lt: todayEnd } },
        }),
        this.prisma.client.appointment.count({
          where: { tenant_id: tenantId, status: 'COMPLETED', scheduled_at: { gte: todayStart, lt: todayEnd } },
        }),
        // patient queue: CHECKED_IN or IN_CONSULTATION
        this.prisma.client.appointment.findMany({
          where: {
            tenant_id: tenantId,
            status: { in: ['CHECKED_IN', 'IN_CONSULTATION'] },
            scheduled_at: { gte: todayStart, lt: todayEnd }
          },
          include: {
            patient: { select: { id: true, full_name: true } },
            doctor: { select: { first_name: true, last_name: true } },
          },
          orderBy: { scheduled_at: 'asc' },
        }),
        this.prisma.client.appointment.findMany({
          where: { tenant_id: tenantId, scheduled_at: { gte: todayStart, lt: todayEnd } },
          include: {
            patient: { select: { id: true, full_name: true } },
            doctor: { select: { first_name: true, last_name: true } },
          },
          orderBy: { scheduled_at: 'asc' },
          take: 20,
        }),
        this.prisma.client.auditLog.findMany({
          where: { tenant_id: tenantId, user_id: userId },
          orderBy: { created_at: 'desc' },
          take: 8,
          select: {
            id: true,
            action: true,
            target_table: true,
            created_at: true,
          },
        }),
      ]);

      return {
        role,
        appointments_today: appointmentsToday,
        completed_appointments_today: completedAppointmentsToday,
        vitals_pending: vitalsPendingCount,
        patient_queue: patientQueue,
        today_appointments: todayAppointments,
        recent_activity: recentActivity.map((entry) => ({
          id: entry.id,
          action: entry.action,
          target_table: entry.target_table,
          created_at: entry.created_at,
          user_name: 'Me',
        })),
      };
    }

    // 4. RECEPTIONIST
    if (role === UserRole.RECEPTIONIST) {
      const [
        appointmentsToday,
        completedAppointmentsToday,
        checkInsToday,
        upcomingCount,
        todayAppointments,
        recentActivity,
      ] = await Promise.all([
        this.prisma.client.appointment.count({
          where: { tenant_id: tenantId, scheduled_at: { gte: todayStart, lt: todayEnd } },
        }),
        this.prisma.client.appointment.count({
          where: { tenant_id: tenantId, status: 'COMPLETED', scheduled_at: { gte: todayStart, lt: todayEnd } },
        }),
        this.prisma.client.appointment.count({
          where: { tenant_id: tenantId, status: 'CHECKED_IN', scheduled_at: { gte: todayStart, lt: todayEnd } },
        }),
        this.prisma.client.appointment.count({
          where: { tenant_id: tenantId, scheduled_at: { gte: new Date() } },
        }),
        this.prisma.client.appointment.findMany({
          where: { tenant_id: tenantId, scheduled_at: { gte: todayStart, lt: todayEnd } },
          include: {
            patient: { select: { id: true, full_name: true } },
            doctor: { select: { first_name: true, last_name: true } },
          },
          orderBy: { scheduled_at: 'asc' },
          take: 20,
        }),
        this.prisma.client.auditLog.findMany({
          where: { tenant_id: tenantId, user_id: userId },
          orderBy: { created_at: 'desc' },
          take: 8,
          select: {
            id: true,
            action: true,
            target_table: true,
            created_at: true,
          },
        }),
      ]);

      return {
        role,
        appointments_today: appointmentsToday,
        completed_appointments_today: completedAppointmentsToday,
        check_ins: checkInsToday,
        upcoming_appointments_count: upcomingCount,
        today_appointments: todayAppointments,
        recent_activity: recentActivity.map((entry) => ({
          id: entry.id,
          action: entry.action,
          target_table: entry.target_table,
          created_at: entry.created_at,
          user_name: 'Me',
        })),
      };
    }

    // 5. LABORATORY_STAFF
    if (role === UserRole.LABORATORY_STAFF) {
      const [
        pendingLabs,
        processingLabs,
        completedToday,
        labQueue,
        recentActivity,
      ] = await Promise.all([
        this.prisma.client.labOrder.count({
          where: { tenant_id: tenantId, status: { in: ['ORDERED', 'SAMPLE_COLLECTED', 'PROCESSING'] } },
        }),
        this.prisma.client.labOrder.count({
          where: { tenant_id: tenantId, status: 'PROCESSING' },
        }),
        this.prisma.client.labOrder.count({
          where: {
            tenant_id: tenantId,
            status: 'COMPLETED',
            updated_at: { gte: todayStart, lt: todayEnd }
          },
        }),
        this.prisma.client.labOrder.findMany({
          where: {
            tenant_id: tenantId,
            status: { in: ['ORDERED', 'SAMPLE_COLLECTED', 'PROCESSING'] }
          },
          include: {
            patient: { select: { id: true, full_name: true } },
            ordered_by: { select: { first_name: true, last_name: true } },
          },
          orderBy: { created_at: 'asc' },
          take: 20,
        }),
        this.prisma.client.auditLog.findMany({
          where: { tenant_id: tenantId, user_id: userId },
          orderBy: { created_at: 'desc' },
          take: 8,
          select: {
            id: true,
            action: true,
            target_table: true,
            created_at: true,
          },
        }),
      ]);

      return {
        role,
        pending_labs: pendingLabs,
        processing_labs: processingLabs,
        completed_today: completedToday,
        lab_queue: labQueue,
        recent_activity: recentActivity.map((entry) => ({
          id: entry.id,
          action: entry.action,
          target_table: entry.target_table,
          created_at: entry.created_at,
          user_name: 'Me',
        })),
      };
    }

    // 6. ACCOUNTANT
    if (role === UserRole.ACCOUNTANT) {
      const monthStart = new Date(todayStart.getFullYear(), todayStart.getMonth(), 1);

      const [
        openInvoices,
        paymentsToday,
        paymentsThisMonth,
        overdueCount,
        recentInvoices,
        recentActivity,
      ] = await Promise.all([
        this.prisma.client.invoice.findMany({
          where: { tenant_id: tenantId, status: { in: [InvoiceStatus.DRAFT, InvoiceStatus.ISSUED, InvoiceStatus.OVERDUE] } },
          select: { grand_total: true },
        }),
        this.prisma.client.payment.findMany({
          where: { tenant_id: tenantId, paid_at: { gte: todayStart, lt: todayEnd } },
          select: { amount: true },
        }),
        this.prisma.client.payment.findMany({
          where: { tenant_id: tenantId, paid_at: { gte: monthStart } },
          select: { amount: true },
        }),
        this.prisma.client.invoice.count({
          where: { tenant_id: tenantId, status: InvoiceStatus.OVERDUE },
        }),
        this.prisma.client.invoice.findMany({
          where: { tenant_id: tenantId },
          include: {
            patient: { select: { id: true, full_name: true } },
          },
          orderBy: { created_at: 'desc' },
          take: 10,
        }),
        this.prisma.client.auditLog.findMany({
          where: { tenant_id: tenantId, user_id: userId },
          orderBy: { created_at: 'desc' },
          take: 8,
          select: {
            id: true,
            action: true,
            target_table: true,
            created_at: true,
          },
        }),
      ]);

      return {
        role,
        open_invoices_amount: openInvoices.reduce((sum, invoice) => sum + Number(invoice.grand_total), 0),
        paid_today_amount: paymentsToday.reduce((sum, p) => sum + Number(p.amount), 0),
        monthly_revenue: paymentsThisMonth.reduce((sum, p) => sum + Number(p.amount), 0),
        overdue_invoices_count: overdueCount,
        recent_invoices: recentInvoices,
        recent_activity: recentActivity.map((entry) => ({
          id: entry.id,
          action: entry.action,
          target_table: entry.target_table,
          created_at: entry.created_at,
          user_name: 'Me',
        })),
      };
    }

    // 7. PATIENT
    if (role === UserRole.PATIENT) {
      const patientId = user.patient_id;
      if (!patientId) {
        return { role, error: 'No associated patient profile found' };
      }

      const [
        upcomingAppointments,
        prescriptions,
        labOrders,
        upcomingCount,
        activePrescriptionsCount,
        completedLabsCount,
      ] = await Promise.all([
        this.prisma.client.appointment.findMany({
          where: { tenant_id: tenantId, patient_id: patientId, scheduled_at: { gte: new Date() } },
          include: {
            doctor: { select: { first_name: true, last_name: true } },
          },
          orderBy: { scheduled_at: 'asc' },
          take: 5,
        }),
        this.prisma.client.prescription.findMany({
          where: { tenant_id: tenantId, patient_id: patientId },
          include: {
            doctor: { select: { first_name: true, last_name: true } },
          },
          orderBy: { created_at: 'desc' },
          take: 5,
        }),
        this.prisma.client.labOrder.findMany({
          where: { tenant_id: tenantId, patient_id: patientId },
          include: {
            ordered_by: { select: { first_name: true, last_name: true } },
            results: true,
          },
          orderBy: { created_at: 'desc' },
          take: 5,
        }),
        this.prisma.client.appointment.count({
          where: { tenant_id: tenantId, patient_id: patientId, scheduled_at: { gte: new Date() } },
        }),
        this.prisma.client.prescription.count({
          where: { tenant_id: tenantId, patient_id: patientId, is_cancelled: false },
        }),
        this.prisma.client.labOrder.count({
          where: { tenant_id: tenantId, patient_id: patientId, status: 'COMPLETED' },
        }),
      ]);

      return {
        role,
        my_upcoming_appointments: upcomingAppointments,
        my_prescriptions: prescriptions,
        my_lab_results: labOrders,
        upcoming_appointments_count: upcomingCount,
        active_prescriptions_count: activePrescriptionsCount,
        completed_labs_count: completedLabsCount,
      };
    }

    return { role, error: 'Dashboard not defined for this role' };
  }

  async clinic(tenantId: string) {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    const [patients, invoices, prescriptions, labOrders, auditEvents] = await Promise.all([
      this.prisma.client.patient.count({ where: { tenant_id: tenantId } }),
      this.prisma.client.invoice.findMany({
        where: { tenant_id: tenantId, created_at: { gte: monthStart } },
        select: { status: true, grand_total: true },
      }),
      this.prisma.client.prescription.count({ where: { tenant_id: tenantId, created_at: { gte: monthStart } } }),
      this.prisma.client.labOrder.count({ where: { tenant_id: tenantId, created_at: { gte: monthStart } } }),
      this.prisma.client.auditLog.count({ where: { tenant_id: tenantId, created_at: { gte: monthStart } } }),
    ]);

    const paidRevenue = invoices
      .filter((invoice) => invoice.status === InvoiceStatus.PAID)
      .reduce((sum, invoice) => sum + Number(invoice.grand_total), 0);

    return {
      month_start: monthStart.toISOString(),
      total_patients: patients,
      invoices_created: invoices.length,
      paid_revenue: paidRevenue,
      open_revenue: invoices
        .filter((invoice) => invoice.status !== InvoiceStatus.PAID && invoice.status !== InvoiceStatus.CANCELLED)
        .reduce((sum, invoice) => sum + Number(invoice.grand_total), 0),
      prescriptions_created: prescriptions,
      lab_orders_created: labOrders,
      audit_events: auditEvents,
    };
  }
}
