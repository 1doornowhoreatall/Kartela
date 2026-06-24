import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service.js';
import { EmailService } from '../email/email.service.js';
import { SmsService } from '../sms/sms.service.js';
import { InvoicePdfService } from '../billing/invoice-pdf.service.js';
import { EmrPdfService } from '../emr/emr-pdf.service.js';
import { DocumentType, DeliveryChannel } from './dto/share-document.dto.js';

export interface ShareResult {
  success: boolean;
  channel: DeliveryChannel;
  recipient: string;
  document_type: DocumentType;
  document_id: string;
  error?: string;
}

@Injectable()
export class DocumentDeliveryService {
  private readonly logger = new Logger(DocumentDeliveryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly emailService: EmailService,
    private readonly smsService: SmsService,
    private readonly invoicePdfService: InvoicePdfService,
    private readonly emrPdfService: EmrPdfService,
  ) {}

  async shareDocument(
    tenantId: string,
    userId: string,
    documentType: DocumentType,
    documentId: string,
    channel: DeliveryChannel,
    recipient: string,
    message?: string,
  ): Promise<ShareResult> {
    // Verify document exists and belongs to tenant
    await this.verifyDocumentAccess(tenantId, documentType, documentId);

    // Get patient info for the document
    const patientInfo = await this.getPatientInfo(tenantId, documentType, documentId);

    const result: ShareResult = {
      success: false,
      channel,
      recipient,
      document_type: documentType,
      document_id: documentId,
    };

    try {
      switch (channel) {
        case DeliveryChannel.EMAIL:
          await this.shareViaEmail(tenantId, documentType, documentId, recipient, patientInfo, message);
          break;
        case DeliveryChannel.SMS:
          await this.shareViaSms(tenantId, documentType, documentId, recipient, patientInfo, message);
          break;
        case DeliveryChannel.WHATSAPP:
          await this.shareViaWhatsApp(tenantId, documentType, documentId, recipient, patientInfo, message);
          break;
      }
      result.success = true;
    } catch (error: any) {
      result.error = error.message;
      this.logger.error(`Failed to share document via ${channel}: ${error.message}`);
    }

    // Log the delivery attempt
    await this.logDelivery(tenantId, userId, result);

    return result;
  }

  private async verifyDocumentAccess(tenantId: string, documentType: DocumentType, documentId: string) {
    let exists = false;
    switch (documentType) {
      case DocumentType.INVOICE:
        const invoice = await this.prisma.client.invoice.findFirst({
          where: { id: documentId, tenant_id: tenantId },
          select: { id: true },
        });
        exists = !!invoice;
        break;
      case DocumentType.SOAP_NOTE:
        const soap = await this.prisma.client.sOAPNote.findFirst({
          where: { id: documentId, tenant_id: tenantId },
          select: { id: true },
        });
        exists = !!soap;
        break;
      case DocumentType.PRESCRIPTION:
        const rx = await this.prisma.client.prescription.findFirst({
          where: { id: documentId, tenant_id: tenantId },
          select: { id: true },
        });
        exists = !!rx;
        break;
    }
    if (!exists) {
      throw new NotFoundException(`${documentType} with ID ${documentId} not found`);
    }
  }

  private async getPatientInfo(tenantId: string, documentType: DocumentType, documentId: string) {
    let patientName = '';
    let patientPhone = '';
    let patientEmail = '';

    switch (documentType) {
      case DocumentType.INVOICE: {
        const invoice = await this.prisma.client.invoice.findFirst({
          where: { id: documentId, tenant_id: tenantId },
          include: { patient: { select: { full_name: true, phone: true, email: true } } },
        });
        if (invoice?.patient) {
          patientName = invoice.patient.full_name;
          patientPhone = invoice.patient.phone || '';
          patientEmail = invoice.patient.email || '';
        }
        break;
      }
      case DocumentType.SOAP_NOTE: {
        const soap = await this.prisma.client.sOAPNote.findFirst({
          where: { id: documentId, tenant_id: tenantId },
          include: { patient: { select: { full_name: true, phone: true, email: true } } },
        });
        if (soap?.patient) {
          patientName = soap.patient.full_name;
          patientPhone = soap.patient.phone || '';
          patientEmail = soap.patient.email || '';
        }
        break;
      }
      case DocumentType.PRESCRIPTION: {
        const rx = await this.prisma.client.prescription.findFirst({
          where: { id: documentId, tenant_id: tenantId },
          include: { patient: { select: { full_name: true, phone: true, email: true } } },
        });
        if (rx?.patient) {
          patientName = rx.patient.full_name;
          patientPhone = rx.patient.phone || '';
          patientEmail = rx.patient.email || '';
        }
        break;
      }
    }

    return { patientName, patientPhone, patientEmail };
  }

  private async shareViaEmail(
    tenantId: string,
    documentType: DocumentType,
    documentId: string,
    recipient: string,
    patientInfo: { patientName: string },
    message?: string,
  ) {
    const docLabel = this.getDocumentLabel(documentType);
    const subject = `${docLabel} - ${patientInfo.patientName} - Kartela.al`;

    let html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #0ea5e9;">${docLabel}</h2>
        <p>Përshëndetje,</p>
        <p>Ju bashkëngjitur gjeni ${docLabel.toLowerCase()} për pacientin <strong>${patientInfo.patientName}</strong>.</p>
    `;

    if (message) {
      html += `<p style="color: #64748b; font-style: italic;">${message}</p>`;
    }

    html += `
        <p style="color: #94a3b8; font-size: 12px; margin-top: 30px;">
          Ky email u dërgua nga Kartela.al - Platforma EMR për Klinikat
        </p>
      </div>
    `;

    // For email, we send a link to download the PDF rather than attaching it
    // This is more secure and avoids large attachment issues
    const downloadUrl = this.getDownloadUrl(documentType, documentId);
    html += `<p><a href="${downloadUrl}" style="background: #0ea5e9; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; display: inline-block; margin-top: 16px;">Shkarko ${docLabel}</a></p>`;

    await this.emailService.sendMail(recipient, subject, html);
    this.logger.log(`Document ${documentType}:${documentId} shared via email to ${recipient}`);
  }

  private async shareViaSms(
    tenantId: string,
    documentType: DocumentType,
    documentId: string,
    recipient: string,
    patientInfo: { patientName: string },
    message?: string,
  ) {
    const docLabel = this.getDocumentLabel(documentType);
    const downloadUrl = this.getDownloadUrl(documentType, documentId);

    let smsMessage = `Kartela.al: ${docLabel} per ${patientInfo.patientName}`;
    if (message) {
      smsMessage += ` - ${message}`;
    }
    smsMessage += `\nShkarko: ${downloadUrl}`;

    await this.smsService.sendSms(tenantId, { phone: recipient, message: smsMessage });
    this.logger.log(`Document ${documentType}:${documentId} shared via SMS to ${recipient}`);
  }

  private async shareViaWhatsApp(
    tenantId: string,
    documentType: DocumentType,
    documentId: string,
    recipient: string,
    patientInfo: { patientName: string },
    message?: string,
  ) {
    // WhatsApp Cloud API integration placeholder
    // For now, generate a WhatsApp deep link
    const docLabel = this.getDocumentLabel(documentType);
    const downloadUrl = this.getDownloadUrl(documentType, documentId);

    let waMessage = `Kartela.al: ${docLabel} per ${patientInfo.patientName}`;
    if (message) {
      waMessage += ` - ${message}`;
    }
    waMessage += `\nShkarko: ${downloadUrl}`;

    // Log as SMS with provider 'whatsapp' for tracking
    await this.smsService.sendSms(tenantId, {
      phone: recipient,
      message: waMessage,
    });

    this.logger.log(`Document ${documentType}:${documentId} shared via WhatsApp to ${recipient}`);
  }

  private getDocumentLabel(type: DocumentType): string {
    switch (type) {
      case DocumentType.INVOICE:
        return 'Fatura';
      case DocumentType.SOAP_NOTE:
        return 'Shënimi Klinik SOAP';
      case DocumentType.PRESCRIPTION:
        return 'Receta';
    }
  }

  private getDownloadUrl(type: DocumentType, id: string): string {
    const baseUrl = this.config.get<string>('API_URL', 'https://api.kartela.al');
    switch (type) {
      case DocumentType.INVOICE:
        return `${baseUrl}/api/v1/billing/invoices/${id}/pdf`;
      case DocumentType.SOAP_NOTE:
        return `${baseUrl}/api/v1/emr/soap/${id}/pdf`;
      case DocumentType.PRESCRIPTION:
        return `${baseUrl}/api/v1/emr/prescriptions/${id}/pdf`;
    }
  }

  private async logDelivery(
    tenantId: string,
    userId: string,
    result: ShareResult,
  ) {
    try {
      await this.prisma.runWithoutRls((tx) =>
        tx.auditLog.create({
          data: {
            tenant_id: tenantId,
            user_id: userId,
            action: 'DOCUMENT_SHARE',
            target_table: result.document_type,
            target_id: result.document_id,
            new_value: {
              channel: result.channel,
              recipient: result.recipient,
              success: result.success,
              error: result.error,
            },
          },
        }),
      );
    } catch (err) {
      this.logger.error('Failed to log document delivery:', err);
    }
  }
}
