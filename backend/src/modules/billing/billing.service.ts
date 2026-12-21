import { BadRequestException, ConflictException, Inject, Injectable, Logger, NotFoundException, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateInvoiceDto } from './dto/create-invoice.dto.js';
import { UpdateInvoiceDto } from './dto/update-invoice.dto.js';
import { RefundInvoiceDto } from './dto/refund-invoice.dto.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';
import { InvoiceStatus, PaymentMethod } from '@prisma/client';
import { FISCALIZATION_PROVIDER, FiscalizationProvider } from './providers/fiscalization.provider.js';
import type { FiscalizationResult } from './providers/fiscalization.provider.js';
import { NotificationService } from '../notification/notification.service.js';
import { EmailService } from '../email/email.service.js';
import { AuditService } from '../audit/audit.service.js';
import * as crypto from 'crypto';

/** Round to 2 decimals so Decimal-derived float math stays stable in reports. */
function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Raw query result types for offline invoice processing */
interface OfflineInvoiceRow {
  id: string;
  tenant_id: string;
  grand_total: string | number;
  status: string;
  tenant_fiscal_code: string | null;
}

interface InvoiceItemRow {
  service_name: string;
  quantity: number;
  unitPrice: string | number;
  totalPrice: string | number;
}

interface PaymentRow {
  payment_method: string;
  paid_at: Date | null;
}



@Injectable()
export class BillingService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BillingService.name);
  private invoiceProcessingInterval: NodeJS.Timeout | null = null;
  
  constructor(
    private readonly prisma: PrismaService,
    @Inject(FISCALIZATION_PROVIDER)
    private readonly fiscalizationProvider: FiscalizationProvider,
    private readonly notifications: NotificationService,
    private readonly email: EmailService,
    private readonly audit: AuditService,
  ) {}

  onModuleInit() {
    // Process offline invoices 10s after bootstrap, and every 5 minutes thereafter
    setTimeout(() => this.processOfflineInvoices(), 10000);
    this.invoiceProcessingInterval = setInterval(() => this.processOfflineInvoices(), 300000);
  }

  onModuleDestroy() {
    if (this.invoiceProcessingInterval) {
      clearInterval(this.invoiceProcessingInterval);
    }
  }

  async createInvoice(tenantId: string, dto: CreateInvoiceDto, userId: string) {
    await this.ensurePatientBelongsToTenant(tenantId, dto.patient_id);
    if (dto.appointment_id) {
      await this.ensureAppointmentBelongsToPatient(tenantId, dto.appointment_id, dto.patient_id);
    }

    let subtotal = 0;
    const itemsData = dto.items.map((item) => {
      const total = item.quantity * item.unit_price;
      subtotal += total;
      return {
        // Composite tenant FK: must equal the parent invoice's tenant_id.
        tenant_id: tenantId,
        service_name: item.service_name,
        quantity: item.quantity,
        unit_price: item.unit_price,
        vat_rate: 0.0, // standard 0% for medical services in Albania
        total,
      };
    });

    const vatAmount = 0.0;

    // Apply discount
    const discountPercent = dto.discount_percent ?? 0;
    const discountAmount = subtotal * (discountPercent / 100);
    const grandTotal = subtotal - discountAmount + vatAmount;

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 30); // 30 days default payment term

    const invoice = await this.prisma.client.invoice.create({
      data: {
        tenant_id: tenantId,
        patient_id: dto.patient_id,
        appointment_id: dto.appointment_id || null,
        status: InvoiceStatus.DRAFT,
        total_amount: subtotal,
        vat_amount: vatAmount,
        grand_total: grandTotal,
        discount_percent: discountPercent,
        discount_amount: discountAmount,
        payment_due_date: dueDate,
        created_by: userId,
        items: {
          create: itemsData,
        },
      },
      include: {
        items: true,
        patient: {
          select: { full_name: true, national_id: true },
        },
      },
    });

    // Fire notification (fire-and-forget)
    void this.notifyInvoice(tenantId, userId, invoice);

    // Fire invoice email (fire-and-forget)
    void this.sendInvoiceEmail(tenantId, invoice);

    return invoice;
  }

  async fiscalizeInvoice(tenantId: string, id: string, paymentMethod: PaymentMethod, userId: string, user?: { role: string; patient_id?: string | null }) {
    const invoice = await this.prisma.client.invoice.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        items: true,
        tenant: true,
      },
    });

    if (!invoice) {
      throw new NotFoundException(`Invoice with ID ${id} not found`);
    }

    if (user?.role === 'PATIENT' && user?.patient_id && invoice.patient_id !== user.patient_id) {
      throw new NotFoundException(`Invoice with ID ${id} not found`);
    }

    if (invoice.status === InvoiceStatus.PAID) {
      throw new BadRequestException('Invoice is already paid and fiscalized');
    }

    let fiscalization: FiscalizationResult | null = null;
    const issuedAt = new Date();
    let fiscalizationError: Error | null = null;

    // ── Attempt fiscalization with exponential-backoff retries ─────────────────
    //
    // Retries on transient DPT errors:
    //   • Network / timeout errors
    //   • HTTP 429 (rate limited)
    //   • HTTP 5xx (DPT server-side errors)
    //
    // Does NOT retry on:
    //   • HTTP 400/401/403/404 — invoice data is bad, retries won't help
    //   • Stub mode — not a real provider, no point retrying
    //
    // If all attempts fail, falls through to the OFFLINE_FALLBACK path below.

    const RETRY_ATTEMPTS = 3;
    const BASE_DELAY_MS   = 1_000;  // 1 second
    const MAX_DELAY_MS    = 8_000;  // 8 seconds

    for (let attempt = 1; attempt <= RETRY_ATTEMPTS; attempt++) {
      try {
        fiscalization = await this.fiscalizationProvider.fiscalize({
          invoiceId: invoice.id,
          tenantFiscalCode: invoice.tenant.fiscal_code,
          amount: Number(invoice.grand_total),
          paymentMethod,
          issuedAt,
          items: invoice.items.map((item) => ({
            name: item.service_name,
            quantity: item.quantity,
            unitPrice: Number(item.unit_price),
            totalPrice: Number(item.total),
          })),
        });
        // Success — break out of retry loop
        break;
      } catch (err: any) {
        fiscalizationError = err;
        const isRetriable =
          attempt < RETRY_ATTEMPTS && (
            err?.code === 'ECONNRESET' ||
            err?.code === 'ENOTFOUND' ||
            err?.code === 'ETIMEDOUT' ||
            err?.code === 'ECONNREFUSED' ||
            err?.response?.status === 429 ||
            (err?.response?.status !== undefined && err.response.status >= 500)
          );

        if (isRetriable) {
          // Exponential backoff: 1 s → 2 s → 4 s
          const delay = Math.min(BASE_DELAY_MS * Math.pow(2, attempt - 1), MAX_DELAY_MS);
          this.logger.warn(
            `⚠️  DPT fiscalization attempt ${attempt}/${RETRY_ATTEMPTS} failed ` +
            `[${err?.response?.status ?? err?.code ?? 'network'}]: ${err.message}. ` +
            `Retrying in ${delay}ms…`
          );
          await new Promise<void>((resolve) => setTimeout(resolve, delay));
        } else {
          // Non-retriable or last attempt — stop retrying
          this.logger.error(
            `DPT fiscalization failed (non-retriable, attempt ${attempt}/${RETRY_ATTEMPTS}): ${err.message}`
          );
          break;
        }
      }
    }

    // ── Apply fiscalization result or fallback to offline ─────────────────────

    if (fiscalization) {
      // Check if fiscalization was done in stub mode
      if (fiscalization.mode === 'stub') {
        this.logger.warn(
          `⚠️  Invoice ${id} fiscalized in STUB mode - NOT legally valid!\n` +
          `Configure DPT certificates and set FISCALIZATION_PROVIDER=production for real fiscalization.`
        );
      }

      // Update invoice fields with tenant scope on the final write.
      await this.prisma.client.invoice.updateMany({
        where: { id, tenant_id: tenantId },
        data: {
          status: InvoiceStatus.PAID,
          fiscal_code: fiscalization.nslf,
          fiscal_url: fiscalization.verificationUrl,
          invoice_number: fiscalization.invoiceNumber,
          updated_by: userId,
        },
      });
      const updatedInvoice = await this.findInvoice(tenantId, id);

      // Record payment transaction
      await this.prisma.client.payment.create({
        data: {
          tenant_id: tenantId,
          invoice_id: id,
          amount: invoice.grand_total,
          payment_method: paymentMethod,
          transaction_ref: `FISK-${fiscalization.nivf.slice(0, 8)}`,
          created_by: userId,
        },
      });

      return {
        ...updatedInvoice,
        nivf: fiscalization.nivf,
        fiscalization_provider: fiscalization.provider,
        fiscalization_mode: fiscalization.mode,
        verification_url: fiscalization.verificationUrl,
        warning: fiscalization.mode === 'stub' ? 'This invoice was fiscalized in stub mode and is NOT legally valid.' : undefined,
      };
    }

    // All retry attempts exhausted or non-retriable error — offline fallback
    {
      const year = issuedAt.getFullYear();
      const random = crypto.randomInt(100000, 999999);
      const tempInvoiceNumber = `OFFLINE_${invoice.tenant.fiscal_code || 'UNCONFIGURED-NIPT'}/${year}/${random}`;
      const tempNivf = crypto.createHash('sha256').update(`${tempInvoiceNumber}_${invoice.grand_total.toString()}`).digest('hex').toUpperCase();
      const tempNslf = `OFFLINE_${crypto.randomUUID()}`;
      const tempUrl = `https://efiskalizimi.tatime.gov.al/temporary-offline-link?invoiceId=${invoice.id}`;

      this.logger.warn(
        `⚠️  Invoice ${id} fiscalized in OFFLINE mode - NOT legally valid!\n` +
        `DPT fiscalization failed after ${RETRY_ATTEMPTS} attempts: ${fiscalizationError?.message}\n` +
        `Invoice will be retried automatically when DPT becomes available.`
      );

      // Update invoice as paid offline (do not specify 'notes').
      await this.prisma.client.invoice.updateMany({
        where: { id, tenant_id: tenantId },
        data: {
          status: InvoiceStatus.PAID,
          fiscal_code: tempNslf,
          fiscal_url: tempUrl,
          invoice_number: tempInvoiceNumber,
          updated_by: userId,
        },
      });
      const updatedInvoice = await this.findInvoice(tenantId, id);

      // Record payment transaction
      await this.prisma.client.payment.create({
        data: {
          tenant_id: tenantId,
          invoice_id: id,
          amount: invoice.grand_total,
          payment_method: paymentMethod,
          transaction_ref: `OFFLINE-${tempNivf.slice(0, 8)}`,
          created_by: userId,
        },
      });

      return {
        ...updatedInvoice,
        nivf: tempNivf,
        fiscalization_provider: 'OFFLINE_FALLBACK',
        fiscalization_mode: 'offline',
        verification_url: tempUrl,
        warning: 'Invoice fiscalized in offline mode. DPT verification is required for legal validity.',
      };
    }
  }

  async findTenantInvoices(
    tenantId: string,
    pagination?: PaginationDto,
    user?: { role: string; patient_id?: string | null },
    status?: string,
  ): Promise<PaginatedResponse<any>> {
    const page = pagination?.page || 1;
    const limit = pagination?.limit || 20;
    const skip = (page - 1) * limit;

    const where: any = { tenant_id: tenantId };
    if (status && (Object.values(InvoiceStatus) as string[]).includes(status)) {
      where.status = status as InvoiceStatus;
    }
    if (user?.role === 'PATIENT' && user?.patient_id) {
      where.patient_id = user.patient_id;
    }

    const [data, total] = await Promise.all([
      this.prisma.client.invoice.findMany({
        where,
        skip,
        take: limit,
        include: {
          patient: {
            select: { full_name: true },
          },
        },
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.client.invoice.count({ where }),
    ]);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async updateInvoice(tenantId: string, id: string, dto: UpdateInvoiceDto) {
    const invoice = await this.findInvoice(tenantId, id);

    if (invoice.status === InvoiceStatus.PAID) {
      throw new BadRequestException('Cannot update a paid and fiscalized invoice');
    }

    // Determine effective discount percent (existing or updated)
    let discountPercent = invoice.discount_percent ? Number(invoice.discount_percent) : 0;
    if (dto.discount_percent !== undefined) {
      discountPercent = dto.discount_percent;
    }

    if (dto.items) {
      let subtotal = 0;
      const itemsData = dto.items.map((item) => {
        const total = item.quantity * item.unit_price;
        subtotal += total;
        return {
          invoice_id: id,
          // Composite tenant FK: must equal the parent invoice's tenant_id.
          tenant_id: tenantId,
          service_name: item.service_name,
          quantity: item.quantity,
          unit_price: item.unit_price,
          vat_rate: 0.0,
          total,
        };
      });

      const discountAmount = subtotal * (discountPercent / 100);
      const grandTotal = subtotal - discountAmount;

      await this.prisma.client.$transaction([
        this.prisma.client.invoiceItem.deleteMany({
          where: { invoice_id: id, invoice: { tenant_id: tenantId } },
        }),
        this.prisma.client.invoice.updateMany({
          where: { id, tenant_id: tenantId },
          data: {
            total_amount: subtotal,
            grand_total: grandTotal,
            discount_percent: discountPercent,
            discount_amount: discountAmount,
          },
        }),
        this.prisma.client.invoiceItem.createMany({ data: itemsData }),
      ]);

      return this.findInvoice(tenantId, id);
    }

    // No items update — but possibly a standalone discount_percent change
    if (dto.discount_percent !== undefined) {
      const subtotal = Number(invoice.total_amount);
      const discountAmount = subtotal * (discountPercent / 100);
      const grandTotal = subtotal - discountAmount;

      await this.prisma.client.invoice.updateMany({
        where: { id, tenant_id: tenantId },
        data: {
          discount_percent: discountPercent,
          discount_amount: discountAmount,
          grand_total: grandTotal,
        },
      });

      return this.findInvoice(tenantId, id);
    }

    return invoice;
  }

  async deleteInvoice(tenantId: string, id: string) {
    const invoice = await this.findInvoice(tenantId, id);

    if (invoice.status === InvoiceStatus.PAID) {
      throw new BadRequestException('Cannot delete a paid and fiscalized invoice');
    }

    await this.prisma.client.$transaction([
      this.prisma.client.payment.deleteMany({ where: { invoice_id: id, tenant_id: tenantId } }),
      this.prisma.client.invoiceItem.deleteMany({ where: { invoice_id: id, invoice: { tenant_id: tenantId } } }),
      this.prisma.client.invoice.deleteMany({ where: { id, tenant_id: tenantId } }),
    ]);

    return { success: true };
  }

  async findInvoice(tenantId: string, id: string, user?: { role: string; patient_id?: string | null }) {
    const invoice = await this.prisma.client.invoice.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        items: true,
        payments: true,
        patient: true,
        tenant: true,
      },
    });

    if (!invoice) {
      throw new NotFoundException(`Invoice with ID ${id} not found`);
    }

    if (user?.role === 'PATIENT' && user?.patient_id && invoice.patient_id !== user.patient_id) {
      throw new NotFoundException(`Invoice with ID ${id} not found`);
    }

    return invoice;
  }

  // ── Billing Items ──────────────────────────────────────────────────────

  async getBillingItems(tenantId: string) {
    return this.prisma.client.billingItem.findMany({
      where: { tenant_id: tenantId },
      orderBy: { name: 'asc' },
    });
  }

  async createBillingItem(tenantId: string, dto: import('./dto/create-billing-item.dto.js').CreateBillingItemDto) {
    return this.prisma.client.billingItem.create({
      data: {
        tenant_id: tenantId,
        name: dto.name,
        code: dto.code || null,
        unit_price: dto.unit_price,
      },
    });
  }

  async updateBillingItem(tenantId: string, id: string, dto: import('./dto/create-billing-item.dto.js').UpdateBillingItemDto) {
    const item = await this.prisma.client.billingItem.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!item) {
      throw new NotFoundException(`Billing item with ID ${id} not found`);
    }
    return this.prisma.client.billingItem.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.code !== undefined && { code: dto.code }),
        ...(dto.unit_price !== undefined && { unit_price: dto.unit_price }),
        ...(dto.isActive !== undefined && { is_active: dto.isActive }),
      },
    });
  }

  async deleteBillingItem(tenantId: string, id: string) {
    const item = await this.prisma.client.billingItem.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!item) {
      throw new NotFoundException(`Billing item with ID ${id} not found`);
    }
    await this.prisma.client.billingItem.delete({ where: { id } });
    return { success: true };
  }

  // ── Mixed Payments ─────────────────────────────────────────────────────

  async recordMixedPayment(
    tenantId: string,
    invoiceId: string,
    dto: import('./dto/mixed-payment.dto.js').MixedPaymentDto,
    userId: string,
  ) {
    const invoice = await this.findInvoice(tenantId, invoiceId);

    if (invoice.status === InvoiceStatus.PAID) {
      throw new BadRequestException('Invoice is already paid');
    }

    // Validate that payment allocations sum up to grand_total
    const totalAllocated = dto.payments.reduce((sum, p) => sum + p.amount, 0);
    const grandTotal = Number(invoice.grand_total);

    if (Math.abs(totalAllocated - grandTotal) > 0.01) {
      throw new BadRequestException(
        `Payment total (${totalAllocated.toFixed(2)}) does not match invoice grand total (${grandTotal.toFixed(2)})`,
      );
    }

    // Create a Payment record for each allocation
    await this.prisma.client.$transaction(
      dto.payments.map((allocation) =>
        this.prisma.client.payment.create({
          data: {
            tenant_id: tenantId,
            invoice_id: invoiceId,
            amount: allocation.amount,
            payment_method: allocation.payment_method,
            transaction_ref: `MIXED-${crypto.randomUUID().slice(0, 8)}`,
            created_by: userId,
          },
        }),
      ),
    );

    // Update invoice status to PAID
    await this.prisma.client.invoice.updateMany({
      where: { id: invoiceId, tenant_id: tenantId },
      data: {
        status: InvoiceStatus.PAID,
        updated_by: userId,
      },
    });

    return this.findInvoice(tenantId, invoiceId);
  }

  // ── Invoice Share ──────────────────────────────────────────────────────

  async shareInvoice(
    tenantId: string,
    invoiceId: string,
    dto: import('./dto/share-invoice.dto.js').ShareInvoiceDto,
    userId: string,
  ) {
    const invoice = await this.findInvoice(tenantId, invoiceId);

    let result: Record<string, any> = { method: dto.method };

    switch (dto.method) {
      case 'PDF': {
        // PDF generation is handled by controller returning buffer
        result.message = 'PDF generated — use the /pdf endpoint to download';
        break;
      }
      case 'EMAIL': {
        const recipient = dto.recipient || invoice.patient?.email;
        if (!recipient) {
          throw new BadRequestException('No email recipient provided and patient has no email on file');
        }
        const tenant = await this.prisma.client.tenant.findUnique({
          where: { id: tenantId },
          select: { name: true },
        });
        const patientName = invoice.patient?.full_name || 'Pacienti';
        const amount = Number(invoice.grand_total || 0).toLocaleString();
        const invoiceNumber = invoice.invoice_number || invoiceId.slice(0, 8);
        await this.email.sendInvoiceEmail(recipient, patientName, amount, invoiceNumber, tenant?.name || 'Klinika');
        result.message = `Invoice emailed to ${recipient}`;
        break;
      }
      case 'SMS': {
        // SMS provider is stub — just log the share
        const recipient = dto.recipient || invoice.patient?.phone;
        result.message = `Invoice SMS share logged for ${recipient || 'no recipient'}`;
        break;
      }
      case 'LINK': {
        // Generate a secure token-based URL
        const token = crypto.randomBytes(32).toString('hex');
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
        result.share_url = `/billing/invoices/${invoiceId}/shared?token=${token}`;
        result.expires_at = expiresAt.toISOString();
        result.message = 'Secure share link generated';
        break;
      }
    }

    // Log to InvoiceShareLog
    await this.prisma.client.invoiceShareLog.create({
      data: {
        invoice_id: invoiceId,
        tenant_id: tenantId,
        share_method: dto.method,
        shared_with: dto.recipient || null,
        shared_by: userId,
      },
    });

    return result;
  }

  // ── Patient balances ─────────────────────────────────────────────────

  /**
   * Per-patient outstanding balances (tenant-scoped, paginated).
   *
   * MATH / ASSUMPTIONS (documented per lead):
   *  - An invoice contributes max(grand_total − Σ payments.amount, 0) while
   *    its status is NOT CANCELLED. Refunded invoices are CANCELLED (see
   *    refundInvoice) and administratively cancelled invoices never
   *    contribute. This follows the existing open-revenue convention in the
   *    reports module (non-PAID, non-CANCELLED) but additionally offsets
   *    recorded payments, since Payment.invoice_id links payments to
   *    invoices unambiguously.
   *  - PAID invoices normally contribute 0 (the service records payments
   *    equal to grand_total when marking PAID); the Math.max floor also
   *    neutralises negative correction invoices produced by voidInvoice.
   *  - invoice_count counts only invoices that actually carry an outstanding
   *    amount (> 0).
   *  - Aggregation runs in memory over the tenant's non-cancelled invoices
   *    (clinic-scale volumes); revisit with DB-side aggregation if volume
   *    grows.
   */
  async getPatientBalances(tenantId: string, pagination?: PaginationDto): Promise<PaginatedResponse<any>> {
    const page = pagination?.page || 1;
    const limit = pagination?.limit || 20;

    const invoices = await this.prisma.client.invoice.findMany({
      where: { tenant_id: tenantId, status: { notIn: [InvoiceStatus.CANCELLED, InvoiceStatus.REFUNDED] } },
      select: {
        patient_id: true,
        grand_total: true,
        payments: { select: { amount: true } },
      },
    });

    const byPatient = new Map<
      string,
      { patient_id: string; outstanding_total: number; invoice_count: number }
    >();
    for (const inv of invoices) {
      const paid = inv.payments.reduce((sum: number, p: { amount: unknown }) => sum + Number(p.amount), 0);
      const outstanding = Math.max(Number(inv.grand_total) - paid, 0);
      if (outstanding <= 0) continue;

      const row =
        byPatient.get(inv.patient_id) ??
        { patient_id: inv.patient_id, outstanding_total: 0, invoice_count: 0 };
      row.outstanding_total += outstanding;
      row.invoice_count += 1;
      byPatient.set(inv.patient_id, row);
    }

    const rows = Array.from(byPatient.values()).sort(
      (a, b) => b.outstanding_total - a.outstanding_total || a.patient_id.localeCompare(b.patient_id),
    );
    const total = rows.length;
    const start = (page - 1) * limit;
    const pageRows = rows.slice(start, start + limit);

    const patientIds = pageRows.map((r) => r.patient_id);
    const patients = patientIds.length
      ? await this.prisma.client.patient.findMany({
          where: { id: { in: patientIds }, tenant_id: tenantId },
          select: { id: true, full_name: true },
        })
      : [];
    const nameById = new Map(patients.map((p) => [p.id, p.full_name]));

    return {
      data: pageRows.map((r) => ({
        patient_id: r.patient_id,
        patient_name: nameById.get(r.patient_id) ?? null,
        outstanding_total: roundCurrency(r.outstanding_total),
        invoice_count: r.invoice_count,
      })),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ── Aging report ─────────────────────────────────────────────────────

  /**
   * Aging of outstanding invoices by age in whole days since invoice
   * creation (created_at — the issue-date proxy available on the model).
   *
   * Buckets (exhaustive, non-overlapping; age = floor((now − created_at)/day),
   * negative ages clamped to 0):
   *   current : 0 days (issued today)
   *   1_30    : 1–30 days
   *   31_60   : 31–60 days
   *   61_90   : 61–90 days
   *   90_plus : more than 90 days
   *
   * Only invoices that actually carry an outstanding amount (same math as
   * getPatientBalances) are bucketed; bucket totals are outstanding amounts.
   */
  async getAgingReport(tenantId: string) {
    const invoices = await this.prisma.client.invoice.findMany({
      where: { tenant_id: tenantId, status: { notIn: [InvoiceStatus.CANCELLED, InvoiceStatus.REFUNDED] } },
      select: {
        id: true,
        created_at: true,
        grand_total: true,
        payments: { select: { amount: true } },
      },
    });

    const buckets = [
      { bucket: 'current', min_age_days: 0, max_age_days: 0, total: 0, count: 0 },
      { bucket: '1_30', min_age_days: 1, max_age_days: 30, total: 0, count: 0 },
      { bucket: '31_60', min_age_days: 31, max_age_days: 60, total: 0, count: 0 },
      { bucket: '61_90', min_age_days: 61, max_age_days: 90, total: 0, count: 0 },
      { bucket: '90_plus', min_age_days: 91, max_age_days: null, total: 0, count: 0 },
    ];

    const now = Date.now();
    for (const inv of invoices) {
      const paid = inv.payments.reduce((sum: number, p: { amount: unknown }) => sum + Number(p.amount), 0);
      const outstanding = Math.max(Number(inv.grand_total) - paid, 0);
      if (outstanding <= 0) continue;

      const createdAt = new Date(inv.created_at).getTime();
      const ageDays = Number.isFinite(createdAt)
        ? Math.max(Math.floor((now - createdAt) / 86_400_000), 0)
        : 0;

      const bucket =
        ageDays === 0 ? buckets[0]
        : ageDays <= 30 ? buckets[1]
        : ageDays <= 60 ? buckets[2]
        : ageDays <= 90 ? buckets[3]
        : buckets[4];

      bucket.total = roundCurrency(bucket.total + outstanding);
      bucket.count += 1;
    }

    return {
      as_of: new Date(now).toISOString(),
      buckets,
      grand_total_outstanding: roundCurrency(buckets.reduce((sum, b) => sum + b.total, 0)),
      grand_total_count: buckets.reduce((sum, b) => sum + b.count, 0),
    };
  }

  // ── Service price list ───────────────────────────────────────────────

  /**
   * Read-only price list. The schema has no dedicated Service/price model —
   * BillingItem (tenant-scoped, unit_price + is_active) IS the clinic's price
   * list, so this endpoint exposes its ACTIVE entries only.
   */
  async getServicePriceList(tenantId: string) {
    const items = await this.prisma.client.billingItem.findMany({
      where: { tenant_id: tenantId, is_active: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        code: true,
        unit_price: true,
        is_active: true,
      },
    });

    return items.map((item) => ({
      id: item.id,
      name: item.name,
      code: item.code,
      unit_price: Number(item.unit_price),
      is_active: item.is_active,
    }));
  }

  private async ensurePatientBelongsToTenant(tenantId: string, patientId: string) {
    const patient = await this.prisma.client.patient.findFirst({
      where: { id: patientId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!patient) {
      throw new NotFoundException(`Patient with ID ${patientId} not found`);
    }
  }

  private async ensureAppointmentBelongsToPatient(tenantId: string, appointmentId: string, patientId: string) {
    const appointment = await this.prisma.client.appointment.findFirst({
      where: { id: appointmentId, tenant_id: tenantId, patient_id: patientId },
      select: { id: true },
    });
    if (!appointment) {
      throw new BadRequestException('Appointment does not belong to the selected patient');
    }
  }

  /**
   * Process offline invoices that failed DPT fiscalization.
   *
   * RLS strategy (Phase 0 audit, migration 20261221200000):
   *  - The initial scan is inherently cross-tenant (it must find OFFLINE_
   *    invoices from every tenant), so it runs under runWithoutRls - a
   *    legitimate background maintenance job, not clinical request traffic.
   *  - Per-invoice work knows the tenant id, so the read and write phases run
   *    under runWithTenant(tenant_id): RLS stays enforced per tenant and each
   *    invoice is processed in its own short transaction. The external DPT
   *    call is intentionally made BETWEEN the two transactions so no database
   *    transaction is held open across network I/O.
   */
  async processOfflineInvoices() {
    try {
      // Cross-tenant scan of offline invoices - legitimate RLS bypass for this maintenance job.
      const offlineInvoices = await this.prisma.runWithoutRls(async (tx) =>
        (await tx.$queryRaw`
          SELECT
            i.id,
            i.tenant_id,
            i.grand_total,
            i.status,
            t.fiscal_code as tenant_fiscal_code
          FROM invoices i
          JOIN tenants t ON i.tenant_id = t.id
          WHERE i.status = 'PAID'
            AND i.fiscal_code LIKE 'OFFLINE_%'
          LIMIT 50
        `) as OfflineInvoiceRow[],
      );

      if (!offlineInvoices || offlineInvoices.length === 0) {
        return;
      }

      this.logger.log(`Found ${offlineInvoices.length} offline invoices to retry fiscalization`);

      for (const invoice of offlineInvoices) {
        try {
          // Read phase - tenant-scoped transaction (tenant id is known), so RLS applies.
          const { items, payments } = await this.prisma.runWithTenant(invoice.tenant_id, async (tx) => {
            // Get invoice items
            const items = (await tx.$queryRaw`
              SELECT
                ii.service_name,
                ii.quantity,
                ii.unit_price as "unitPrice",
                ii.total as "totalPrice"
              FROM invoice_items ii
              JOIN invoices i ON i.id = ii.invoice_id
              WHERE ii.invoice_id = ${invoice.id}
                AND i.tenant_id = ${invoice.tenant_id}
            `) as InvoiceItemRow[];

            // Get payment info
            const payments = (await tx.$queryRaw`
              SELECT
                payment_method,
                paid_at
              FROM payments
              WHERE invoice_id = ${invoice.id}
                AND tenant_id = ${invoice.tenant_id}
              ORDER BY created_at DESC
              LIMIT 1
            `) as PaymentRow[];

            return { items, payments };
          });

          if (!payments || payments.length === 0) {
            continue;
          }

          const payment = payments[0];
          const paymentMethod = payment.payment_method as PaymentMethod;
          const issuedAt = payment.paid_at || new Date();

          // External DPT call - deliberately outside any DB transaction.
          const fiscalization = await this.fiscalizationProvider.fiscalize({
            invoiceId: invoice.id,
            tenantFiscalCode: invoice.tenant_fiscal_code,
            amount: Number(invoice.grand_total),
            paymentMethod,
            issuedAt,
            subsequentDeliveryType: 1,
            items: items.map((item: any) => ({
              name: item.service_name,
              quantity: item.quantity,
              unitPrice: Number(item.unitPrice),
              totalPrice: Number(item.totalPrice),
            })),
          });

          // Write phase - tenant-scoped transaction (tenant id is known), so RLS applies.
          await this.prisma.runWithTenant(invoice.tenant_id, async (tx) => {
            // Update invoice with real fiscalization
            await tx.$executeRaw`
              UPDATE invoices
              SET fiscal_code = ${fiscalization.nslf},
                  fiscal_url = ${fiscalization.verificationUrl},
                  invoice_number = ${fiscalization.invoiceNumber},
                  updated_at = NOW()
              WHERE id = ${invoice.id}
                AND tenant_id = ${invoice.tenant_id}
            `;

            // Update payment transaction reference
            await tx.$executeRaw`
              UPDATE payments
              SET transaction_ref = ${`FISK-${fiscalization.nivf.slice(0, 8)}`}
              WHERE invoice_id = ${invoice.id}
                AND tenant_id = ${invoice.tenant_id}
            `;
          });

          this.logger.log(`Successfully re-fiscalized offline invoice ${invoice.id}`);
        } catch (err) {
          this.logger.warn(`Failed to re-fiscalize invoice ${invoice.id}: ${err}`);
          // ignore individual error, retry next time
        }
      }
    } catch (e) {
      this.logger.warn(`Error processing offline invoices: ${e}`);
    }
  }

  async voidInvoice(tenantId: string, id: string, userId: string) {
    const invoice = await this.prisma.client.invoice.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        items: true,
        tenant: true,
      },
    });

    if (!invoice) {
      throw new NotFoundException(`Invoice with ID ${id} not found`);
    }

    if (invoice.status !== InvoiceStatus.PAID) {
      throw new BadRequestException('Only paid and fiscalized invoices can be voided');
    }

    if (invoice.fiscal_code && invoice.fiscal_code.startsWith('VOID_')) {
      throw new BadRequestException('Invoice is already voided');
    }

    // Create correction invoice with negative quantities and values
    const correctionInvoice = await this.prisma.client.invoice.create({
      data: {
        tenant_id: tenantId,
        patient_id: invoice.patient_id,
        appointment_id: invoice.appointment_id,
        status: InvoiceStatus.PAID,
        total_amount: -invoice.total_amount,
        vat_amount: -invoice.vat_amount,
        grand_total: -invoice.grand_total,
        payment_due_date: new Date(),
        created_by: userId,
        invoice_number: `CORR-${invoice.invoice_number}`,
        fiscal_code: `VOID-${invoice.fiscal_code}`,
        fiscal_url: invoice.fiscal_url,
        items: {
          create: invoice.items.map((item) => ({
            // Composite tenant FK: must equal the correction invoice's tenant_id.
            tenant_id: tenantId,
            service_name: `[Correction] ${item.service_name}`,
            quantity: -item.quantity,
            unit_price: item.unit_price,
            vat_rate: item.vat_rate,
            total: -item.total,
          })),
        },
      },
    });

    // Create a negative payment record for the correction
    const correctionPayment = await this.prisma.client.payment.create({
      data: {
        tenant_id: tenantId,
        invoice_id: correctionInvoice.id,
        amount: invoice.grand_total, // Use positive amount for the payment record
        payment_method: PaymentMethod.CASH,
        transaction_ref: `VOID-${invoice.id.slice(0, 8)}`,
        created_by: userId,
      },
    });

    try {
      const fiscalization = await this.fiscalizationProvider.fiscalize({
        invoiceId: correctionInvoice.id,
        tenantFiscalCode: invoice.tenant.fiscal_code,
        amount: Number(invoice.grand_total),
        paymentMethod: PaymentMethod.CASH,
        issuedAt: new Date(),
        items: invoice.items.map((item) => ({
          name: `[Correction] ${item.service_name}`,
          quantity: -item.quantity,
          unitPrice: Number(item.unit_price),
          totalPrice: -Number(item.total),
        })),
      });

      await this.prisma.client.invoice.updateMany({
        where: { id: correctionInvoice.id, tenant_id: tenantId },
        data: {
          fiscal_code: fiscalization.nslf,
          fiscal_url: fiscalization.verificationUrl,
          invoice_number: fiscalization.invoiceNumber,
        },
      });

      await this.prisma.client.payment.updateMany({
        where: { id: correctionPayment.id, tenant_id: tenantId },
        data: {
          transaction_ref: `FISK-${fiscalization.nivf.slice(0, 8)}`,
        },
      });
    } catch (err) {
      const issuedAt = new Date();
      const year = issuedAt.getFullYear();
      const random = crypto.randomInt(100000, 999999);
      const tempInvoiceNumber = `OFFLINE_CORR_${invoice.tenant.fiscal_code || 'UNCONFIGURED-NIPT'}/${year}/${random}`;
      const tempNslf = `OFFLINE_VOID_${crypto.randomUUID()}`;
      
      await this.prisma.client.invoice.updateMany({
        where: { id: correctionInvoice.id, tenant_id: tenantId },
        data: {
          fiscal_code: tempNslf,
          invoice_number: tempInvoiceNumber,
        },
      });
    }

    await this.prisma.client.invoice.updateMany({
      where: { id, tenant_id: tenantId },
      data: {
        fiscal_code: `VOID_${invoice.fiscal_code}`,
      },
    });

    return correctionInvoice;
  }

  // ── Refunds (full + partial; REFUNDED status from cycle 8) ────────────

  /**
   * Refund a fully-paid invoice — FULL or PARTIAL (cycle 6; REFUNDED status cycle 8).
   * Refunds are recorded as negative Payment rows, so partial refunds work within
   * the existing ledger.
   *
   *   - No `amount` (or amount >= refundable balance) => FULL refund: books the
   *     full refundable balance and moves the invoice to REFUNDED (terminal).
   *   - `amount` < refundable balance => PARTIAL refund: books that amount, the
   *     invoice keeps its PAID status, and the outstanding balance drops (balances
   *     and aging already subtract payments).
   *   - `amount` > refundable balance => rejected (400). The refundable balance is
   *     grand_total minus refunds already booked (prior negative Payment rows), so
   *     an invoice can never be over-refunded across multiple partial refunds.
   *
   * STATUS DESIGN (cycle 8): InvoiceStatus.REFUNDED was added (migration
   * 20261221900000) so a fully refunded invoice is distinct from an
   * administratively CANCELLED one. The refund is authoritatively recorded via:
   *   1. a negative Payment row booking the money-out flow in the ledger;
   *   2. a REFUND_INVOICE audit entry carrying old/new values, partial flag, + reason.
   * Balances and aging exclude CANCELLED and REFUNDED invoices, so fully refunded
   * invoices drop out of outstanding totals; partial refunds reduce the outstanding
   * via the netted payment. Re-refund protection: a second refund of a CANCELLED or
   * REFUNDED invoice hits the terminal-state branch (409), and partial refunds are
   * capped by the refundable balance.
   *
   * FISCAL NOTE: voidInvoice() creates a DPT-fiscalized correction invoice for tax
   * reversals. This refund flow records the money flow + status but does NOT emit a
   * fiscal correction document; reconciling refunds with the DPT correction flow is
   * a follow-up (needs schema: refunded_at etc.).
   */
  async refundInvoice(tenantId: string, id: string, dto: RefundInvoiceDto, userId: string) {
    const invoice = await this.prisma.client.invoice.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        // Most recent payment determines the refund method used in the ledger.
        payments: { orderBy: { paid_at: 'desc' } },
      },
    });

    if (!invoice) {
      throw new NotFoundException(`Invoice with ID ${id} not found`);
    }

    if (invoice.status === InvoiceStatus.CANCELLED || invoice.status === InvoiceStatus.REFUNDED) {
      // A CANCELLED or REFUNDED invoice has no refundable balance left — 409.
      throw new ConflictException('Invoice is already cancelled or refunded');
    }

    if (invoice.status !== InvoiceStatus.PAID) {
      // Unpaid states (DRAFT/ISSUED/OVERDUE) have nothing to refund.
      throw new BadRequestException(
        `Only paid invoices can be refunded (current status: ${invoice.status})`,
      );
    }

    const grandTotal = Number(invoice.grand_total);
    // Refundable balance = grand total minus any refunds already booked (prior
    // partial refunds are stored as negative Payment rows). For a freshly paid
    // invoice this equals grand_total, preserving the cycle-5 full-refund
    // behavior; it caps partial refunds so an invoice can never be over-refunded.
    // Prisma returns Decimal objects, not JS numbers. Coerce before filtering:
    // `typeof p.amount === 'number'` is false for Decimal and silently ignored
    // every prior partial refund (allowing repeated refunds beyond grand_total).
    const priorRefunds = (invoice.payments ?? [])
      .map((p: any) => Number(p?.amount))
      .filter((amount: number) => Number.isFinite(amount) && amount < 0)
      .reduce((sum: number, amount: number) => sum + Math.abs(amount), 0);
    const refundableAmount = Math.max(grandTotal - priorRefunds, 0);

    if (refundableAmount <= 0) {
      throw new ConflictException('Invoice has no refundable balance');
    }

    const requestedAmount = dto.amount;
    if (requestedAmount !== undefined && requestedAmount !== null) {
      if (requestedAmount > refundableAmount) {
        throw new BadRequestException(
          `Refund amount (${requestedAmount}) exceeds the refundable balance (${refundableAmount})`,
        );
      }
    }
    // No amount requested (or amount >= balance) => full refund.
    const refundAmount =
      requestedAmount !== undefined && requestedAmount !== null
        ? requestedAmount
        : refundableAmount;
    const isFullRefund = refundAmount >= refundableAmount;
    const refundMethod = invoice.payments?.[0]?.payment_method ?? PaymentMethod.CASH;

    // Book the money-out flow (negative amount). A FULL refund also moves the
    // invoice to its CANCELLED terminal state; a PARTIAL refund leaves the
    // status unchanged and simply reduces the outstanding balance (balances and
    // aging already subtract payments). Both writes are tenant-predicated.
    const ops: any[] = [
      this.prisma.client.payment.create({
        data: {
          tenant_id: tenantId,
          invoice_id: id,
          amount: -refundAmount,
          payment_method: refundMethod,
          transaction_ref: `REFUND-${id.slice(0, 8)}-${crypto.randomUUID().slice(0, 8)}`,
          created_by: userId,
        },
      }),
    ];
    if (isFullRefund) {
      ops.push(
        this.prisma.client.invoice.updateMany({
          where: { id, tenant_id: tenantId },
          data: {
            status: InvoiceStatus.REFUNDED,
            updated_by: userId,
          },
        }),
      );
    }
    await this.prisma.client.$transaction(ops);

    // Authoritative refund audit trail: the generic interceptor cannot know
    // the old status or the caller-provided reason.
    await this.audit.log({
      tenantId,
      userId,
      action: 'REFUND_INVOICE',
      targetTable: 'invoices',
      targetId: id,
      oldValue: { status: invoice.status, grand_total: invoice.grand_total },
      newValue: {
        status: isFullRefund ? InvoiceStatus.REFUNDED : invoice.status,
        refunded: true,
        partial: !isFullRefund,
        refund_amount: refundAmount,
        refundable_balance: refundableAmount,
        reason: dto.reason ?? null,
      },
    });

    return this.findInvoice(tenantId, id);
  }

  /**
   * Fire-and-forget: notify about a new invoice.
   */
  private async notifyInvoice(tenantId: string, userId: string, invoice: any) {
    try {
      const patientName = invoice.patient?.full_name || 'Patient';
      const amount = Number(invoice.grand_total || 0).toLocaleString();
      await this.notifications.create(tenantId, {
        user_id: userId,
        type: 'INVOICE_GENERATED',
        title: 'Invoice Generated',
        message: `Invoice for ${patientName} (${amount} ALL) has been created.`,
        metadata: { invoice_id: invoice.id, amount: String(invoice.grand_total) },
      });
    } catch (error) {
      this.logger.error('Failed to send invoice notification', error);
    }
  }

  private async sendInvoiceEmail(tenantId: string, invoice: any) {
    try {
      const patient = await this.prisma.client.patient.findUnique({
        where: { id: invoice.patient_id },
        select: { email: true, full_name: true },
      });
      if (!patient?.email) return;

      const tenant = await this.prisma.client.tenant.findUnique({
        where: { id: tenantId }, select: { name: true },
      });
      const clinicName = tenant?.name || 'Klinika';
      const patientName = patient.full_name || 'Pacienti';
      const amount = Number(invoice.grand_total || 0).toLocaleString();
      const invoiceNumber = invoice.invoice_number || invoice.id.slice(0, 8);

      await this.email.sendInvoiceEmail(patient.email, patientName, amount, invoiceNumber, clinicName);
    } catch (error) {
      this.logger.error('Failed to send invoice email', error);
    }
  }
}
