import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseInterceptors, ParseUUIDPipe } from '@nestjs/common';
import { UserService } from './user.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';
import { UserRole } from '@prisma/client';

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  @Roles(UserRole.CLINIC_OWNER, UserRole.SUPER_ADMIN)
  async create(
    @CurrentUser() currentUser: any,
    @Body() dto: CreateUserDto,
  ) {
    return this.userService.create(currentUser.tenant_id, currentUser.role, dto);
  }

  @Get()
  @Roles(UserRole.CLINIC_OWNER, UserRole.SUPER_ADMIN, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.LABORATORY_STAFF)
  async findAll(
    @CurrentUser('tenant_id') tenantId: string,
    @Query() pagination?: PaginationDto,
  ): Promise<PaginatedResponse<any>> {
    return this.userService.findAll(tenantId, pagination);
  }

  @Get(':id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.SUPER_ADMIN, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST)
  async findOne(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.userService.findOne(tenantId, id);
  }

  @Patch(':id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.SUPER_ADMIN)
  async update(
    @CurrentUser() currentUser: any,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.userService.update(
      currentUser.tenant_id,
      currentUser.role,
      currentUser.id,
      id,
      dto,
    );
  }

  @Delete(':id')
  @Roles(UserRole.CLINIC_OWNER, UserRole.SUPER_ADMIN)
  async remove(
    @CurrentUser('tenant_id') tenantId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.userService.remove(tenantId, id);
  }
}
