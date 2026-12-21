import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseInterceptors, ParseUUIDPipe } from '@nestjs/common';
import { UserService } from './user.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { CreatePatientAccountDto } from './dto/create-patient-account.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor.js';
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../common/decorators/permissions.decorator.js';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto.js';

@UseInterceptors(TenantInterceptor, AuditInterceptor)
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  private canManageStaff(user: any): boolean {
    const perms: string[] = Array.isArray(user?.permissions) ? user.permissions : [];
    return perms.includes('staff.manage');
  }

  @Post()
  @Permissions('staff.manage')
  async create(
    @CurrentUser() currentUser: any,
    @Body() dto: CreateUserDto,
  ) {
    return this.userService.create(currentUser.tenant_id, currentUser.role, dto);
  }

  /**
   * The only path allowed to create a PATIENT login. Owner/super-admin only;
   * the account is linked to an existing patient in the same clinic.
   */
  @Post('patient-account')
  @Permissions('patients.portal.manage')
  async createPatientAccount(
    @CurrentUser() currentUser: any,
    @Body() dto: CreatePatientAccountDto,
  ) {
    return this.userService.createPatientAccount(currentUser.tenant_id, currentUser.id, dto);
  }

  @Get()
  @Permissions('staff.read')
  async findAll(
    @CurrentUser() currentUser: any,
    @Query() pagination?: PaginationDto,
  ): Promise<PaginatedResponse<any>> {
    return this.userService.findAll(
      currentUser.tenant_id,
      pagination,
      this.canManageStaff(currentUser),
    );
  }

  @Get(':id')
  @Permissions('staff.read')
  async findOne(
    @CurrentUser() currentUser: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.userService.findOne(
      currentUser.tenant_id,
      id,
      this.canManageStaff(currentUser),
    );
  }

  @Patch(':id')
  @Permissions('staff.manage')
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
  @Permissions('staff.manage')
  async remove(
    @CurrentUser() currentUser: any,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.userService.remove(
      currentUser.tenant_id,
      id,
      currentUser.role,
      currentUser.id,
    );
  }
}
