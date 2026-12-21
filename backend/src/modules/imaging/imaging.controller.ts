import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseInterceptors, HttpCode, HttpStatus, ParseUUIDPipe, Version } from '@nestjs/common';
import { ImagingService } from './imaging.service.js';
import { CreateImagingOrderDto } from './dto/create-imaging-order.dto.js';
import { UpdateImagingOrderDto } from './dto/update-imaging-order.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { RequireFeature } from '../../common/decorators/require-feature.decorator.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';
import { paginationFromQuery } from '../../common/utils/query-params.js';
import { UserRole } from '@prisma/client';
import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

class CompleteImagingOrderDto {
  @IsString()
  @IsNotEmpty()
  pacs_study_uid!: string;

  @IsString()
  @IsNotEmpty()
  pacs_url!: string;
}

@RequireFeature('imaging')
@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('imaging')
export class ImagingController {
  constructor(private readonly imagingService: ImagingService) {}

  @Post()
  @Permissions('imaging.order')
  async createOrder(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateImagingOrderDto,
  ) {
    return this.imagingService.createOrder(tenantId, userId, dto);
  }

  @Get()
  @Permissions('imaging.read')
  async findAllOrders(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Query('patientId') patientId?: string,
    @Query('modality') modality?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ): Promise<PaginatedResponse<any>> {
    return this.imagingService.findAllOrders(
      tenantId,
      paginationFromQuery(page, limit),
      patientId,
      modality,
      status,
      user,
    );
  }

  @Get(':id')
  @Permissions('imaging.read')
  async findOrder(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.imagingService.findOrder(tenantId, id, user);
  }

  @Patch(':id')
  @Permissions('imaging.process')
  async updateOrder(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateImagingOrderDto,
  ) {
    return this.imagingService.updateOrder(tenantId, id, dto, userId);
  }

  @Post(':id/complete')
  @Permissions('imaging.process')
  async completeOrder(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CompleteImagingOrderDto,
  ) {
    return this.imagingService.completeOrder(tenantId, id, dto.pacs_study_uid, dto.pacs_url, userId);
  }

  @Post(':id/cancel')
  @Permissions('imaging.process')
  async cancelOrder(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.imagingService.cancelOrder(tenantId, id, userId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Permissions('imaging.order')
  async deleteOrder(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    await this.imagingService.deleteOrder(tenantId, id);
  }
}
