import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import PDFDocument from 'pdfkit';

@Injectable()
export class InvoicePdfService {
  private readonly logger = new Logger(InvoicePdfService.name);

  constructor(private readonly prisma: PrismaService) {}

  async generateInvoicePdf(invoiceId: string, tenantId: string): Promise<Buffer> {
    const invoice = await this.prisma.client.invoice.findFirst({
      where: { id: invoiceId, tenant_id: tenantId },
      include: {
        items: true,
        patient: true,
        tenant: true,
        payments: true,
      },
    });

    if (!invoice) {
      throw new NotFoundException(`Invoice with ID ${invoiceId} not found`);
    }

    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 50 });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err) => reject(err));

      const tenant = invoice.tenant;
      const patient = invoice.patient;

      // --- Clinic Header ---
      doc.fontSize(18).font('Helvetica-Bold').text(tenant.name, { align: 'center' });
      doc.moveDown(0.2);
      doc.fontSize(9).font('Helvetica').text(tenant.address || '', { align: 'center' });
      if (tenant.phone) {
        doc.text(`Tel: ${tenant.phone}`, { align: 'center' });
      }
      if (tenant.email) {
        doc.text(`Email: ${tenant.email}`, { align: 'center' });
      }
      if (tenant.fiscal_code) {
        doc.text(`NIPT: ${tenant.fiscal_code}`, { align: 'center' });
      }

      doc.moveDown(0.5);
      doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke('#cbd5e1');
      doc.moveDown(0.5);

      // --- Invoice Title ---
      doc.fontSize(14).font('Helvetica-Bold').text('FAKTURE / INVOICE', { align: 'center' });
      doc.moveDown(0.5);

      // --- Invoice Info Row ---
      const infoY = doc.y;
      const leftX = 50;
      const rightX = 320;

      doc.fontSize(9).font('Helvetica');

      doc.text('Numri / Invoice No:', leftX, infoY);
      doc.font('Helvetica-Bold').text(invoice.invoice_number || invoice.id.slice(0, 8).toUpperCase(), leftX + 110, infoY);

      doc.font('Helvetica').text('Data / Date:', rightX, infoY);
      doc.font('Helvetica-Bold').text(
        new Date(invoice.created_at).toLocaleDateString('sq-AL'),
        rightX + 80,
        infoY,
      );

      doc.font('Helvetica').text('Statusi / Status:', leftX, infoY + 16);
      doc.font('Helvetica-Bold').text(invoice.status, leftX + 110, infoY + 16);

      doc.font('Helvetica').text('Afati / Due Date:', rightX, infoY + 16);
      doc.font('Helvetica-Bold').text(
        new Date(invoice.payment_due_date).toLocaleDateString('sq-AL'),
        rightX + 80,
        infoY + 16,
      );

      doc.y = infoY + 40;

      // --- Patient Info ---
      doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke('#cbd5e1');
      doc.moveDown(0.3);

      doc.fontSize(9).font('Helvetica-Bold').text('Pacienti / Patient:', leftX);
      doc.moveDown(0.1);
      doc.font('Helvetica').text(patient.full_name, leftX + 2, doc.y);
      if (patient.national_id) {
        doc.text(`NID: ${patient.national_id}`, leftX + 2, doc.y);
      }
      if (patient.phone) {
        doc.text(`Tel: ${patient.phone}`, leftX + 2, doc.y);
      }

      doc.moveDown(0.5);

      // --- Line Items Table ---
      doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke('#cbd5e1');
      doc.moveDown(0.3);

      const tableTop = doc.y;
      const colService = 50;
      const colQty = 310;
      const colUnitPrice = 360;
      const colTotal = 450;

      // Table header
      doc.fontSize(8).font('Helvetica-Bold').fillColor('#64748b');
      doc.text('Sherbimi / Service', colService, tableTop);
      doc.text('Sasia / Qty', colQty, tableTop, { width: 50, align: 'center' });
      doc.text('Cmimi / Price', colUnitPrice, tableTop, { width: 80, align: 'right' });
      doc.text('Totali / Total', colTotal, tableTop, { width: 80, align: 'right' });

      doc.moveDown(0.3);
      doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke('#e2e8f0');
      doc.moveDown(0.3);

      doc.fillColor('#1e293b');

      // Table rows
      for (const item of invoice.items) {
        const rowY = doc.y;
        doc.fontSize(8).font('Helvetica');
        doc.text(item.service_name, colService, rowY, { width: 250 });
        doc.text(String(item.quantity), colQty, rowY, { width: 50, align: 'center' });
        doc.text(`${Number(item.unit_price).toLocaleString()} Lek`, colUnitPrice, rowY, { width: 80, align: 'right' });
        doc.text(`${Number(item.total).toLocaleString()} Lek`, colTotal, rowY, { width: 80, align: 'right' });
        doc.moveDown(0.5);

        // Subtle row separator
        doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke('#f1f5f9');
        doc.moveDown(0.2);
      }

      doc.moveDown(0.3);

      // --- Totals ---
      doc.moveTo(350, doc.y).lineTo(545, doc.y).stroke('#cbd5e1');
      doc.moveDown(0.3);

      const totalsX = 380;
      const totalsValX = 450;

      doc.fontSize(8).font('Helvetica').fillColor('#64748b');
      doc.text('Nenet / Subtotal:', totalsX, doc.y, { width: 70, align: 'right' });
      doc.fillColor('#1e293b').text(`${Number(invoice.total_amount).toLocaleString()} Lek`, totalsValX, doc.y, { width: 80, align: 'right' });

      doc.fillColor('#64748b');
      doc.text('TVSH / VAT:', totalsX, doc.y + 2, { width: 70, align: 'right' });
      doc.fillColor('#1e293b').text(`${Number(invoice.vat_amount).toLocaleString()} Lek`, totalsValX, doc.y, { width: 80, align: 'right' });

      doc.moveDown(0.2);
      doc.moveTo(350, doc.y).lineTo(545, doc.y).stroke('#cbd5e1');
      doc.moveDown(0.3);

      doc.fontSize(10).font('Helvetica-Bold').fillColor('#059669');
      doc.text('TOTALI / GRAND TOTAL:', totalsX, doc.y, { width: 70, align: 'right' });
      doc.text(`${Number(invoice.grand_total).toLocaleString()} Lek`, totalsValX, doc.y, { width: 80, align: 'right' });

      doc.moveDown(0.8);

      // --- Payment Status ---
      doc.fontSize(8).font('Helvetica').fillColor('#64748b');
      doc.text('Statusi i Pageses / Payment Status:', 50);
      doc.font('Helvetica-Bold').fillColor('#1e293b').text(invoice.status, 230, doc.y);

      if (invoice.fiscal_code) {
        doc.moveDown(0.3);
        doc.font('Helvetica').fillColor('#64748b').text('Kodi Fiskal / Fiscal Code:', 50);
        doc.font('Helvetica').fillColor('#1e293b').text(invoice.fiscal_code, 195, doc.y);
      }

      if (invoice.fiscal_url) {
        doc.moveDown(0.3);
        doc.font('Helvetica').fillColor('#64748b').text('Verifikimi / Verification:', 50);
        doc.font('Helvetica').fillColor('#2563eb').text(invoice.fiscal_url, 195, doc.y, { link: invoice.fiscal_url });
      }

      // --- Footer ---
      doc.moveDown(1.5);
      doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke('#cbd5e1');
      doc.moveDown(0.3);
      doc.fontSize(7).font('Helvetica').fillColor('#94a3b8').text(
        `Ky dokument u gjenerua automatikisht nga ${tenant.name} - Kartela.al`,
        50,
        doc.y,
        { align: 'center' },
      );

      doc.end();
    });
  }
}
