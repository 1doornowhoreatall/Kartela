import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseInterceptors, ParseUUIDPipe } from '@nestjs/common';
import { InventoryService } from './inventory.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';
import { CreateItemDto } from './dto/create-item.dto.js';
import { UpdateItemDto } from './dto/update-item.dto.js';
import { RecordMovementDto } from './dto/record-movement.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';
import { paginationFromQuery } from '../../common/utils/query-params.js';
import { UserRole } from '@prisma/client';

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  // ─── Categories ────────────────────────────────────────────────────────────

  @Get('categories')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.ACCOUNTANT, UserRole.LABORATORY_STAFF)
  async getCategories(@CurrentUser('tenant_id') tenantId: string) {
    return this.inventoryService.getCategories(tenantId);
  }

  @Post('categories')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT)
  async createCategory(
    @CurrentUser('tenant_id') tenantId: string,
    @Body() dto: CreateCategoryDto,
  ) {
    return this.inventoryService.createCategory(tenantId, dto);
  }

  @Patch('categories/:id')
  @Roles(UserRole.CLINIC_OWNER)
  async updateCategory(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.inventoryService.updateCategory(tenantId, id, dto);
  }

  @Delete('categories/:id')
  @Roles(UserRole.CLINIC_OWNER)
  async deleteCategory(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.inventoryService.deleteCategory(tenantId, id);
  }

  // ─── Items ─────────────────────────────────────────────────────────────────

  @Get('items')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.ACCOUNTANT, UserRole.LABORATORY_STAFF)
  async getItems(
    @CurrentUser('tenant_id') tenantId: string,
    @Query('categoryId') categoryId?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ): Promise<PaginatedResponse<any>> {
    const pagination = paginationFromQuery(page, limit);
    return this.inventoryService.getItems(tenantId, {
      categoryId,
      search,
      page: pagination.page,
      limit: pagination.limit,
    });
  }

  @Get('items/low-stock')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.ACCOUNTANT, UserRole.LABORATORY_STAFF)
  async getLowStock(@CurrentUser('tenant_id') tenantId: string) {
    return this.inventoryService.getLowStock(tenantId);
  }

  @Get('items/:id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.ACCOUNTANT, UserRole.LABORATORY_STAFF)
  async getItem(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.inventoryService.getItem(tenantId, id);
  }

  @Post('items')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT)
  async createItem(
    @CurrentUser('tenant_id') tenantId: string,
    @Body() dto: CreateItemDto,
  ) {
    return this.inventoryService.createItem(tenantId, dto);
  }

  @Patch('items/:id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.ACCOUNTANT)
  async updateItem(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateItemDto,
  ) {
    return this.inventoryService.updateItem(tenantId, id, dto);
  }

  @Delete('items/:id')
  @Roles(UserRole.CLINIC_OWNER)
  async deleteItem(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.inventoryService.deleteItem(tenantId, id);
  }

  // ─── Movements ─────────────────────────────────────────────────────────────

  @Post('items/:id/movements')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.ACCOUNTANT, UserRole.LABORATORY_STAFF)
  async recordMovement(
    @CurrentUser('tenant_id') tenantId: string,
    @CurrentUser('id') userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RecordMovementDto,
  ) {
    return this.inventoryService.recordMovement(tenantId, userId, id, dto);
  }

  @Get('items/:id/movements')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.ACCOUNTANT, UserRole.LABORATORY_STAFF)
  async getItemMovements(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() pagination?: PaginationDto,
  ): Promise<PaginatedResponse<any>> {
    return this.inventoryService.getMovements(tenantId, id, pagination?.page || 1, pagination?.limit || 20);
  }

  @Get('movements')
  @Roles(UserRole.CLINIC_OWNER, UserRole.DOCTOR, UserRole.NURSE, UserRole.ACCOUNTANT, UserRole.LABORATORY_STAFF)
  async getMovements(
    @CurrentUser('tenant_id') tenantId: string,
    @Query('itemId') itemId?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ): Promise<PaginatedResponse<any>> {
    const pagination = paginationFromQuery(page, limit);
    return this.inventoryService.getMovements(tenantId, itemId, pagination.page || 1, pagination.limit || 20);
  }
}
