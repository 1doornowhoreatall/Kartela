import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

export interface TenantBranding {
  logo_url: string | null;
  clinic_stamp_url: string | null;
  primary_color: string;
  secondary_color: string;
  pdf_header_text: string | null;
  pdf_footer_text: string | null;
  name: string;
}

/** Shared color palette for consistent A4 PDF styling across all documents. */
export const PDF_COLORS = {
  // Page chrome
  headerPrimary: '#0f172a',
  textPrimary: '#0f172a',
  textSecondary: '#334155',
  textMuted: '#64748b',
  textFaint: '#94a3b8',
  // Card / section backgrounds
  cardBg: '#ffffff',
  cardHeaderBg: '#f8fafc',
  cardBorder: '#e2e8f0',
  // Tables
  tableHeaderBg: '#f1f5f9',
  tableHeaderBorder: '#cbd5e1',
  tableRowAltBg: '#fafafa',
  tableBorder: '#e2e8f0',
  // Accent colors
  accentIndigo: '#4f46e5',
  accentBlue: '#1d4ed8',
  accentTeal: '#0f766e',
  accentGreen: '#059669',
  // Status colors
  statusPaid: '#059669',
  statusOverdue: '#dc2626',
  statusSent: '#2563eb',
  statusCancelled: '#64748b',
  statusDraft: '#d97706',
  // Watermark
  watermark: '#e2e8f0',
} as const;

/** Document metadata types for PDFKit doc.info. */
export interface PdfDocumentMeta {
  title: string;
  author: string;
  subject: string;
  keywords?: string;
}

@Injectable()
export class BrandingHelperService {
  constructor(private readonly prisma: PrismaService) {}

  async getBranding(tenantId: string): Promise<TenantBranding> {
    const tenant = await this.prisma.client.tenant.findUniqueOrThrow({
      where: { id: tenantId },
      select: {
        name: true,
        logo_url: true,
        clinic_stamp_url: true,
        primary_color: true,
        secondary_color: true,
        pdf_header_text: true,
        pdf_footer_text: true,
      },
    });

    return {
      logo_url: tenant.logo_url,
      clinic_stamp_url: tenant.clinic_stamp_url,
      primary_color: tenant.primary_color,
      secondary_color: tenant.secondary_color,
      pdf_header_text: tenant.pdf_header_text,
      pdf_footer_text: tenant.pdf_footer_text,
      name: tenant.name,
    };
  }
}
