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
