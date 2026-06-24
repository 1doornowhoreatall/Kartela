import { Controller, Post, Body, UseInterceptors, Logger } from '@nestjs/common';
import { DocumentDeliveryService } from './document-delivery.service.js';
import { ShareDocumentDto } from './dto/share-document.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('documents')
export class DocumentDeliveryController {
  private readonly logger = new Logger(DocumentDeliveryController.name);

  constructor(private readonly documentDeliveryService: DocumentDeliveryService) {}

  @Post('share')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.ACCOUNTANT)
  async shareDocument(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: ShareDocumentDto,
  ) {
    this.logger.log(`Sharing ${dto.document_type}:${dto.document_id} via ${dto.channel} to ${dto.recipient}`);
    return this.documentDeliveryService.shareDocument(
      tenantId,
      userId,
      dto.document_type,
      dto.document_id,
      dto.channel,
      dto.recipient,
      dto.message,
    );
  }
}
