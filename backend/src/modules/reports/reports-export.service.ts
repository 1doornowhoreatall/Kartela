import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { InvoiceStatus, PaymentMethod } from '@prisma/client';

@Injectable()
export class ReportsExportService {
  private readonly logger = new Logger(ReportsExportService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Export invoices as CSV with Albanian headers.
   */
  async exportInvoicesCsv(tenantId: string, from?: string, to?: string): Promise<string> {
    const where: any = { tenant_id: tenantId };
    if (from || to) {
      where.created_at = {};
      if (from) where.created_at.gte = new Date(from);
      if (to) where.created_at.lte = new Date(to);
    }

    const invoices = await this.prisma.client.invoice.findMany({
      where,
      include: {
        patient: { select: { full_name: true } },
        items: { select: { service_name: true, quantity: true, unit_price: true, total: true } },
        payments: { select: { amount: true, payment_method: true, paid_at: true } },
      },
      orderBy: { created_at: 'desc' },
    });

    // CSV Header (Albanian)
    const headers = [
      'Nr. Faturës',
      'Data',
      'Pacienti',
      'Shërbimi',
      'Sasi',
      'Çmimi (Lek)',
      'TVSH (Lek)',
      'Totali (Lek)',
      'Statusi',
      'Mënyra e pagesës',
      'Data e pagesës',
    ];

    const rows = invoices.map((inv) => [
      inv.invoice_number || '—',
      inv.created_at.toISOString().split('T')[0],
      inv.patient?.full_name || '—',
      inv.items.map((i) => i.service_name).join('; '),
      inv.items.reduce((sum, i) => sum + i.quantity, 0).toString(),
      Number(inv.total_amount).toFixed(2),
      Number(inv.vat_amount).toFixed(2),
      Number(inv.grand_total).toFixed(2),
      this.translateStatus(inv.status),
      inv.payments[0]?.payment_method ? this.translatePaymentMethod(inv.payments[0].payment_method) : '—',
      inv.payments[0]?.paid_at?.toISOString()?.split('T')[0] || '—',
    ]);

    return [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n');
  }

  /**
   * Export patients as CSV with Albanian headers.
   */
  async exportPatientsCsv(tenantId: string): Promise<string> {
    const patients = await this.prisma.client.patient.findMany({
      where: { tenant_id: tenantId },
      include: {
        medical_info: { select: { allergies: true, chronic_diseases: true } },
        _count: { select: { appointments: true, invoices: true } },
      },
      orderBy: { created_at: 'desc' },
    });

    const headers = [
      'Emri i plotë',
      'Data e lindjes',
      'Gjinia',
      'Telefoni',
      'Email',
      'NID',
      'Sigurtari',
      'Alergji',
      'Sëmundje kronike',
      'Numri i takimeve',
      'Numri i faturave',
      'Data e regjistrimit',
    ];

    const rows = patients.map((p) => [
      p.full_name,
      p.date_of_birth?.toISOString()?.split('T')[0] || '—',
      p.gender === 'MALE' ? 'Mashkull' : p.gender === 'FEMALE' ? 'Femër' : p.gender,
      p.phone || '—',
      p.email || '—',
      p.national_id || '—',
      p.insurance_provider || 'Private',
      p.medical_info?.allergies?.join('; ') || 'Asnjë',
      p.medical_info?.chronic_diseases?.join('; ') || 'Asnjë',
      p._count?.appointments?.toString() || '0',
      p._count?.invoices?.toString() || '0',
      p.created_at?.toISOString()?.split('T')[0] || '—',
    ]);

    return [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n');
  }

  private translateStatus(status: InvoiceStatus): string {
    const labels: Record<InvoiceStatus, string> = {
      DRAFT: 'Draft',
      ISSUED: 'E lëshuar',
      PAID: 'E paguar',
      CANCELLED: 'E anuluar',
      OVERDUE: 'E vonuar',
      REFUNDED: 'E refunduar',
    };
    return labels[status] || status;
  }

  private translatePaymentMethod(method: PaymentMethod): string {
    const labels: Record<PaymentMethod, string> = {
      CASH: 'Para në dorë',
      CARD: 'Kartë',
      BANK_TRANSFER: 'Transferë bankare',
      INSURANCE: 'Sigurim',
    };
    return labels[method] || method;
  }
}
