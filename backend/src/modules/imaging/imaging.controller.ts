import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseInterceptors, HttpCode, HttpStatus, ParseUUIDPipe, Version } from '@nestjs/common';
import { ImagingService } from './imaging.service.js';
import { CreateImagingOrderDto } from './dto/create-imaging-order.dto.js';
import { UpdateImagingOrderDto } from './dto/update-imaging-order.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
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
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST)
  async createOrder(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateImagingOrderDto,
  ) {
    return this.imagingService.createOrder(tenantId, userId, dto);
  }

  @Get()
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.LABORATORY_STAFF)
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
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.LABORATORY_STAFF)
  async findOrder(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser() user: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.imagingService.findOrder(tenantId, id, user);
  }

  @Patch(':id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST)
  async updateOrder(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateImagingOrderDto,
  ) {
    return this.imagingService.updateOrder(tenantId, id, dto, userId);
  }

  @Post(':id/complete')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async completeOrder(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CompleteImagingOrderDto,
  ) {
    return this.imagingService.completeOrder(tenantId, id, dto.pacs_study_uid, dto.pacs_url, userId);
  }

  @Post(':id/cancel')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE)
  async cancelOrder(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.imagingService.cancelOrder(tenantId, id, userId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR)
  async deleteOrder(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    await this.imagingService.deleteOrder(tenantId, id);
  }
}
