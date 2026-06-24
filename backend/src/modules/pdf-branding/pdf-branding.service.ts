import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { UpdatePdfBrandingDto, PdfBrandingResponseDto } from './pdf-branding.dto.js';

@Injectable()
export class PdfBrandingService {
  constructor(private readonly prisma: PrismaService) {}

  async getBranding(tenantId: string): Promise<PdfBrandingResponseDto> {
    const tenant = await this.prisma.client.tenant.findUnique({
      where: { id: tenantId },
      select: {
        logo_url: true,
        clinic_stamp_url: true,
        primary_color: true,
        secondary_color: true,
        pdf_header_text: true,
        pdf_footer_text: true,
      },
    });

    if (!tenant) {
      throw new NotFoundException(`Tenant with ID ${tenantId} not found`);
    }

    return tenant as PdfBrandingResponseDto;
  }

  async updateBranding(tenantId: string, dto: UpdatePdfBrandingDto): Promise<PdfBrandingResponseDto> {
    // Verify tenant exists
    const existing = await this.prisma.client.tenant.findUnique({
      where: { id: tenantId },
    });

    if (!existing) {
      throw new NotFoundException(`Tenant with ID ${tenantId} not found`);
    }

    const updated = await this.prisma.client.tenant.update({
      where: { id: tenantId },
      data: {
        ...(dto.logo_url !== undefined && { logo_url: dto.logo_url }),
        ...(dto.clinic_stamp_url !== undefined && { clinic_stamp_url: dto.clinic_stamp_url }),
        ...(dto.primary_color !== undefined && { primary_color: dto.primary_color }),
        ...(dto.secondary_color !== undefined && { secondary_color: dto.secondary_color }),
        ...(dto.pdf_header_text !== undefined && { pdf_header_text: dto.pdf_header_text }),
        ...(dto.pdf_footer_text !== undefined && { pdf_footer_text: dto.pdf_footer_text }),
      },
      select: {
        logo_url: true,
        clinic_stamp_url: true,
        primary_color: true,
        secondary_color: true,
        pdf_header_text: true,
        pdf_footer_text: true,
      },
    });

    return updated as PdfBrandingResponseDto;
  }

  async uploadFile(
    tenantId: string,
    fileType: 'logo' | 'stamp',
    fileUrl: string,
  ): Promise<{ file_url: string }> {
    // Verify tenant exists
    const existing = await this.prisma.client.tenant.findUnique({
      where: { id: tenantId },
    });

    if (!existing) {
      throw new NotFoundException(`Tenant with ID ${tenantId} not found`);
    }

    if (fileType === 'logo') {
      const updated = await this.prisma.client.tenant.update({
        where: { id: tenantId },
        data: { logo_url: fileUrl },
        select: { logo_url: true },
      });
      return { file_url: updated.logo_url ?? '' };
    } else {
      const updated = await this.prisma.client.tenant.update({
        where: { id: tenantId },
        data: { clinic_stamp_url: fileUrl },
        select: { clinic_stamp_url: true },
      });
      return { file_url: updated.clinic_stamp_url ?? '' };
    }
  }
}
