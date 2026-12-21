import { Controller, Get, Post, Patch, Delete, Body, Param, Query, Res, UseInterceptors, HttpCode, HttpStatus, ParseUUIDPipe, Logger } from '@nestjs/common';
import { Response } from 'express';
import { BillingService } from './billing.service.js';
import { InvoicePdfService } from './invoice-pdf.service.js';
import { ThermalReceiptService } from './thermal-receipt.service.js';
import { CreateInvoiceDto } from './dto/create-invoice.dto.js';
import { UpdateInvoiceDto } from './dto/update-invoice.dto.js';
import { MixedPaymentDto } from './dto/mixed-payment.dto.js';
import { CreateBillingItemDto, UpdateBillingItemDto } from './dto/create-billing-item.dto.js';
import { ShareInvoiceDto } from './dto/share-invoice.dto.js';
import { RefundInvoiceDto } from './dto/refund-invoice.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';
import { paginationFromQuery } from '../../common/utils/query-params.js';
import { PaymentMethod, UserRole } from '@prisma/client';
import { RequireFeature } from '../../common/decorators/require-feature.decorator.js';

@RequireFeature('billing')
@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('billing')
export class BillingController {
  private readonly logger = new Logger(BillingController.name);

  constructor(
    private readonly billingService: BillingService,
    private readonly invoicePdfService: InvoicePdfService,
    private readonly thermalReceiptService: ThermalReceiptService,
  ) {}

  // ── Invoice endpoints ────────────────────────────────────────────────

  @Post('invoices')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT, UserRole.DOCTOR, UserRole.RECEPTIONIST)
  async createInvoice(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateInvoiceDto,
  ) {
    return this.billingService.createInvoice(tenantId, dto, userId);
  }

  @Post('invoices/:id/fiscalize')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT, UserRole.RECEPTIONIST)
  async fiscalizeInvoice(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body('payment_method') paymentMethod: PaymentMethod,
  ) {
    // If paymentMethod is missing or invalid, default to CASH
    const actualPaymentMethod = paymentMethod || PaymentMethod.CASH;
    return this.billingService.fiscalizeInvoice(tenantId, id, actualPaymentMethod, userId, user);
  }

  @Post('invoices/:id/payments')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT, UserRole.RECEPTIONIST)
  async recordMixedPayment(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: MixedPaymentDto,
  ) {
    return this.billingService.recordMixedPayment(tenantId, id, dto, userId);
  }

  @Post('invoices/:id/share')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT, UserRole.RECEPTIONIST)
  async shareInvoice(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ShareInvoiceDto,
  ) {
    return this.billingService.shareInvoice(tenantId, id, dto, userId);
  }

  @Get('invoices')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async findTenantInvoices(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ): Promise<PaginatedResponse<any>> {
    return this.billingService.findTenantInvoices(
      tenantId,
      paginationFromQuery(page, limit),
      user,
      status,
    );
  }

  @Patch('invoices/:id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT)
  async updateInvoice(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateInvoiceDto,
  ) {
    return this.billingService.updateInvoice(tenantId, id, dto);
  }

  @Delete('invoices/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT)
  async deleteInvoice(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    await this.billingService.deleteInvoice(tenantId, id);
  }

  @Post('invoices/:id/void')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT)
  async voidInvoice(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.billingService.voidInvoice(tenantId, id, userId);
  }

  @Post('invoices/:id/refund')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT)
  async refundInvoice(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RefundInvoiceDto,
  ) {
    return this.billingService.refundInvoice(tenantId, id, dto, userId);
  }

  @Get('invoices/:id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async findInvoice(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.billingService.findInvoice(tenantId, id, user);
  }

  @Get('invoices/:id/pdf')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT, UserRole.RECEPTIONIST, UserRole.PATIENT)
  async downloadInvoicePdf(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Res() res: Response,
  ) {
    this.logger.log(`Generating PDF for invoice ${id}`);
    const pdfBuffer = await this.invoicePdfService.generateInvoicePdf(id, tenantId, user);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="fatura-${id.slice(0, 8)}.pdf"`,
      'Content-Length': pdfBuffer.length,
    });
    res.end(pdfBuffer);
  }

  @Get('invoices/:id/receipt')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT, UserRole.RECEPTIONIST)
  async downloadThermalReceipt(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query('format') format: string,
    @Res() res: Response,
  ) {
    if (format === 'thermal') {
      this.logger.log(`Generating thermal receipt for invoice ${id}`);
      const pdfBuffer = await this.thermalReceiptService.generateThermalReceipt(id, tenantId);
      res.set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="fature-${id.slice(0, 8)}-80mm.pdf"`,
        'Content-Length': pdfBuffer.length,
      });
      res.end(pdfBuffer);
    } else {
      this.logger.log(`Generating A4 PDF for invoice ${id}`);
      const pdfBuffer = await this.invoicePdfService.generateInvoicePdf(id, tenantId);
      res.set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="fatura-${id.slice(0, 8)}.pdf"`,
        'Content-Length': pdfBuffer.length,
      });
      res.end(pdfBuffer);
    }
  }

  // ── Balances, aging & price list ─────────────────────────────────────

  @Get('balances')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT)
  async getPatientBalances(
    @CurrentUser('tenant_id') tenantId: string,
    @Query() pagination?: PaginationDto,
  ): Promise<PaginatedResponse<any>> {
    return this.billingService.getPatientBalances(tenantId, pagination);
  }

  @Get('aging')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT)
  async getAgingReport(
    @CurrentUser('tenant_id') tenantId: string,
  ) {
    return this.billingService.getAgingReport(tenantId);
  }

  @Get('services')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT, UserRole.DOCTOR, UserRole.RECEPTIONIST)
  async getServicePriceList(
    @CurrentUser('tenant_id') tenantId: string,
  ) {
    return this.billingService.getServicePriceList(tenantId);
  }

  // ── Billing Items endpoints ──────────────────────────────────────────

  @Get('items')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT, UserRole.DOCTOR, UserRole.RECEPTIONIST)
  async getBillingItems(
    @CurrentUser('tenant_id') tenantId: string,
  ) {
    return this.billingService.getBillingItems(tenantId);
  }

  @Post('items')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT)
  async createBillingItem(
    @CurrentUser('tenant_id') tenantId: string,
    @Body() dto: CreateBillingItemDto,
  ) {
    return this.billingService.createBillingItem(tenantId, dto);
  }

  @Patch('items/:id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT)
  async updateBillingItem(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateBillingItemDto,
  ) {
    return this.billingService.updateBillingItem(tenantId, id, dto);
  }

  @Delete('items/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.CLINIC_OWNER)
  async deleteBillingItem(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    await this.billingService.deleteBillingItem(tenantId, id);
  }
}
