import { Controller, Get, Post, Patch, Delete, Body, Query, Param, UseGuards, ParseUUIDPipe, Res, HttpCode, HttpStatus, Req } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Response, Request } from 'express';
import { Public } from '../../common/decorators/public.decorator.js';
import { AdminService } from './admin.service.js';
import { AdminLoginDto } from './dto/admin-login.dto.js';
import { CreateTenantDto, UpdateTenantDto } from './dto/tenant-admin.dto.js';
import { UpdateUserAdminDto } from './dto/update-user-admin.dto.js';
import { CreateUserAdminDto } from './dto/create-user-admin.dto.js';
import { UpdateSubscriptionAdminDto } from './dto/update-subscription-admin.dto.js';
import { CreatePlanDto, UpdatePlanDto } from './dto/plan-admin.dto.js';
import { PlatformAdminGuard } from './guards/platform-admin.guard.js';
import { PlatformAdminRoute } from '../../common/decorators/platform-admin-route.decorator.js';
import { CsrfGuard } from './guards/csrf.guard.js';
import { ContactService } from '../contact/contact.service.js';
import { AdminAuditQueryDto } from './dto/admin-audit-query.dto.js';

@Controller('admin')
// Protected handlers carry @UseGuards(PlatformAdminGuard) individually. Keeping
// the platform guard at class level also guarded POST auth/login (which only has
// @Public()), making login require the very token it issues. CsrfGuard stays at
// class level and now correctly skips @Public() login/logout.
@UseGuards(CsrfGuard)
@PlatformAdminRoute()
export class AdminController {
  private readonly isProduction: boolean;
  private readonly adminCookieDomain?: string;

  constructor(
    private readonly adminService: AdminService,
    private readonly configService: ConfigService,
    private readonly contactService: ContactService,
  ) {
    this.isProduction = this.configService.get<string>('nodeEnv') === 'production';
    this.adminCookieDomain =
      this.configService.get<string>('ADMIN_JWT_COOKIE_DOMAIN') ||
      this.configService.get<string>('APP_DOMAIN') ||
      undefined;
  }

  private getAdminContext(req: Request) {
    const user = (req as any).user;
    return {
      adminId: (user?.id as string) ?? null,
      ip: (req.ip as string) ?? (req.socket.remoteAddress as string) ?? null,
      userAgent: (req.headers['user-agent'] as string) ?? null,
    };
  }

  private setAdminCookie(response: Response, accessToken: string) {
    response.cookie('adminAccessToken', accessToken, {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'lax',
      maxAge: 15 * 60 * 1000,
      path: '/api/v1/admin',
      ...(this.adminCookieDomain ? { domain: this.adminCookieDomain } : {}),
    });
  }

  @Post('auth/login')
  @Public()
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: AdminLoginDto, @Req() req: Request, @Res({ passthrough: true }) response: Response) {
    const result = await this.adminService.login(dto, req.ip ?? undefined, req.headers['user-agent'] ?? undefined);
    this.setAdminCookie(response, result.access_token);
    return result;
  }

  @Post('auth/logout')
  @Public()
  @HttpCode(HttpStatus.OK)
  async logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie('adminAccessToken', {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'lax',
      path: '/api/v1/admin',
      ...(this.adminCookieDomain ? { domain: this.adminCookieDomain } : {}),
    });
    return { success: true };
  }

  @Get('auth/me')
  @UseGuards(PlatformAdminGuard)
  async me(@Req() req: Request) {
    return { admin: (req as any).user };
  }

  @Post('auth/refresh')
  @UseGuards(PlatformAdminGuard)
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) response: Response) {
    // PlatformAdminGuard has already verified the admin-only cookie, its JWT
    // signature, and that the platform admin still exists and is active.
    const result = await this.adminService.refreshSession((req as any).user);
    this.setAdminCookie(response, result.access_token);
    return result;
  }

  @Get('dashboard')
  @UseGuards(PlatformAdminGuard)
  async dashboard() {
    return this.adminService.getDashboardStats();
  }

  @Get('tenants')
  @UseGuards(PlatformAdminGuard)
  async findAllTenants() {
    return this.adminService.findAllTenants();
  }

  @Post('tenants')
  @UseGuards(PlatformAdminGuard)
  async createTenant(@Body() dto: CreateTenantDto, @Req() req: Request) {
    const ctx = this.getAdminContext(req);
    return this.adminService.createTenant(dto, ctx.adminId, ctx.ip, ctx.userAgent);
  }

  @Get('tenants/:id/patients')
  @UseGuards(PlatformAdminGuard)
  async findTenantPatients(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.adminService.findTenantPatients(id);
  }

  @Patch('tenants/:id')
  @UseGuards(PlatformAdminGuard)
  async updateTenant(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateTenantDto, @Req() req: Request) {
    const ctx = this.getAdminContext(req);
    return this.adminService.updateTenant(id, dto, ctx.adminId, ctx.ip, ctx.userAgent);
  }

  @Get('users')
  @UseGuards(PlatformAdminGuard)
  async findAllUsers(@Query('q') query?: string) {
    return this.adminService.findAllUsers(query);
  }

  @Post('users')
  @UseGuards(PlatformAdminGuard)
  async createUser(@Body() dto: CreateUserAdminDto, @Req() req: Request) {
    const ctx = this.getAdminContext(req);
    return this.adminService.createUser(dto, ctx.adminId, ctx.ip, ctx.userAgent);
  }

  @Patch('users/:id')
  @UseGuards(PlatformAdminGuard)
  async updateUser(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateUserAdminDto, @Req() req: Request) {
    const ctx = this.getAdminContext(req);
    return this.adminService.updateUser(id, dto, ctx.adminId, ctx.ip, ctx.userAgent);
  }

  @Get('subscriptions')
  @UseGuards(PlatformAdminGuard)
  async findAllSubscriptions() {
    return this.adminService.findAllSubscriptions();
  }

  @Patch('subscriptions/:id')
  @UseGuards(PlatformAdminGuard)
  async updateSubscription(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateSubscriptionAdminDto, @Req() req: Request) {
    const ctx = this.getAdminContext(req);
    return this.adminService.updateSubscription(id, dto.status, ctx.adminId, ctx.ip, ctx.userAgent);
  }

  @Get('audit')
  @UseGuards(PlatformAdminGuard)
  async findAllAuditLogs(@Query() query: AdminAuditQueryDto) {
    return this.adminService.findAllAuditLogs(query);
  }

  @Get('plans')
  @UseGuards(PlatformAdminGuard)
  async findAllPlans() {
    return this.adminService.findAllPlans();
  }

  @Post('plans')
  @UseGuards(PlatformAdminGuard)
  async createPlan(@Body() dto: CreatePlanDto, @Req() req: Request) {
    const ctx = this.getAdminContext(req);
    return this.adminService.createPlan(dto, ctx.adminId, ctx.ip, ctx.userAgent);
  }

  @Patch('plans/:id')
  @UseGuards(PlatformAdminGuard)
  async updatePlan(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdatePlanDto, @Req() req: Request) {
    const ctx = this.getAdminContext(req);
    return this.adminService.updatePlan(id, dto, ctx.adminId, ctx.ip, ctx.userAgent);
  }

  @Delete('plans/:id')
  @UseGuards(PlatformAdminGuard)
  async deletePlan(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: Request) {
    const ctx = this.getAdminContext(req);
    return this.adminService.deletePlan(id, ctx.adminId, ctx.ip, ctx.userAgent);
  }

  // ── Contact-form inbox ────────────────────────────────────────────────────
  @Get('contact-messages')
  @UseGuards(PlatformAdminGuard)
  async findContactMessages(@Query('status') status?: string) {
    return this.contactService.findAll(status);
  }

  @Patch('contact-messages/:id/read')
  @UseGuards(PlatformAdminGuard)
  async markContactMessageRead(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.contactService.markRead(id);
  }

  @Patch('contact-messages/:id/archive')
  @UseGuards(PlatformAdminGuard)
  async archiveContactMessage(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.contactService.archive(id);
  }
}
