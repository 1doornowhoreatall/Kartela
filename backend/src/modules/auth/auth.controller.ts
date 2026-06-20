import { Controller, Get, Post, Body, Req, Res, HttpCode, HttpStatus, UnauthorizedException, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request, Response } from 'express';
import { AuthService } from './auth.service.js';
import { GoogleAuthService } from './google-auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { MfaVerifyDto } from './dto/mfa-verify.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { LoginRateLimitGuard } from '../../common/guards/login-rate-limit.guard.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { UserRole } from '@prisma/client';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly googleAuthService: GoogleAuthService,
    private readonly configService: ConfigService,
  ) {
    this.isProduction = this.configService.get<string>('nodeEnv') === 'production';
  }

  private readonly isProduction: boolean;

    @Public()
  @Post('google')
  async googleAuth(
    @Body('credential') credential: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (!credential) {
      throw new UnauthorizedException('Missing Google credential');
    }
    const result = await this.googleAuthService.authenticateWithGoogle(credential);
    if (result.refreshToken) {
      this.setCookie(response, result.refreshToken);
      delete (result as any).refreshToken;
    }
    if (result.accessToken) {
      this.setAccessTokenCookie(response, result.accessToken);
      delete (result as any).accessToken;
    }
    return result;
  }

  @Public()
  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.register(dto);
    if (result.refreshToken) {
      this.setCookie(response, result.refreshToken);
      delete (result as any).refreshToken;
    }
    if (result.accessToken) {
      this.setAccessTokenCookie(response, result.accessToken);
      delete (result as any).accessToken;
    }
    return result;
  }

  @Public()
  @Post('login')
  @UseGuards(LoginRateLimitGuard)
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.login(dto);
    if (!result.mfa_required) {
      if (result.refreshToken) {
        this.setCookie(response, result.refreshToken);
        delete (result as any).refreshToken;
      }
      if (result.accessToken) {
        this.setAccessTokenCookie(response, result.accessToken);
        delete (result as any).accessToken;
      }
    }
    return result;
  }

  @Public()
  @Post('mfa/verify')
  @HttpCode(HttpStatus.OK)
  async verifyMfa(
    @Body() dto: MfaVerifyDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.verifyMfa(dto);
    if (result.refreshToken) {
      this.setCookie(response, result.refreshToken);
      delete (result as any).refreshToken;
    }
    if (result.accessToken) {
      this.setAccessTokenCookie(response, result.accessToken);
      delete (result as any).accessToken;
    }
    return result;
  }

  @Roles(UserRole.CLINIC_OWNER, UserRole.SUPER_ADMIN, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.LABORATORY_STAFF, UserRole.ACCOUNTANT, UserRole.PATIENT)
  @Post('mfa/setup')
  async setupMfa(@CurrentUser('id') userId: string) {
    return this.authService.generateMfaSetup(userId);
  }

  @Roles(UserRole.CLINIC_OWNER, UserRole.SUPER_ADMIN, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.LABORATORY_STAFF, UserRole.ACCOUNTANT, UserRole.PATIENT)
  @Post('mfa/enable')
  @HttpCode(HttpStatus.OK)
  async enableMfa(
    @CurrentUser('id') userId: string,
    @Body('code') code: string,
  ) {
    return this.authService.enableMfa(userId, code);
  }

  @Roles(UserRole.CLINIC_OWNER, UserRole.SUPER_ADMIN, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.LABORATORY_STAFF, UserRole.ACCOUNTANT, UserRole.PATIENT)
  @Post('mfa/disable')
  @HttpCode(HttpStatus.OK)
  async disableMfa(
    @CurrentUser('id') userId: string,
    @Body('code') code: string,
    @Body('password') password: string,
  ) {
    return this.authService.disableMfa(userId, code, password);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const token = request.cookies?.refreshToken;
    if (!token) {
      throw new UnauthorizedException('Refresh token missing');
    }

    const tokens = await this.authService.refreshToken(token);
    this.setCookie(response, tokens.refreshToken);
    this.setAccessTokenCookie(response, tokens.accessToken);
    return { success: true };
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Roles(UserRole.CLINIC_OWNER, UserRole.SUPER_ADMIN, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.LABORATORY_STAFF, UserRole.ACCOUNTANT, UserRole.PATIENT)
  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @CurrentUser('id') userId: string,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(userId, dto);
  }

  @Public()
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(@Body('token') token: string) {
    return this.authService.verifyEmail(token);
  }

  @Public()
  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  async resendVerification(@Body('email') email: string) {
    return this.authService.resendVerificationEmail(email);
  }

  @Roles(UserRole.CLINIC_OWNER, UserRole.SUPER_ADMIN, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.LABORATORY_STAFF, UserRole.ACCOUNTANT, UserRole.PATIENT)
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @CurrentUser('id') userId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.authService.revokeToken(userId);
    const cookieDomain = this.configService.get<string>('APP_DOMAIN', 'kartela.al');
    response.clearCookie('refreshToken', {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'lax',
      path: '/api/v1/auth/refresh',
      domain: cookieDomain,
    });
    response.clearCookie('accessToken', {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'lax',
      path: '/',
      domain: cookieDomain,
    });
    return { success: true };
  }

  @Roles(UserRole.CLINIC_OWNER, UserRole.SUPER_ADMIN, UserRole.DOCTOR, UserRole.NURSE, UserRole.RECEPTIONIST, UserRole.LABORATORY_STAFF, UserRole.ACCOUNTANT, UserRole.PATIENT)
  @Get('me')
  @HttpCode(HttpStatus.OK)
  async me(@CurrentUser() user: any) {
    if (!user) {
      throw new UnauthorizedException('Not authenticated');
    }
    return { user };
  }

  private setCookie(response: Response, token: string, name: string = 'refreshToken', maxAge: number = 7 * 24 * 60 * 60 * 1000, path: string = '/api/v1/auth/refresh') {
    response.cookie(name, token, {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'lax',
      maxAge,
      path,
      domain: this.configService.get<string>('APP_DOMAIN', 'kartela.al'),
    });
  }

  private setAccessTokenCookie(response: Response, token: string) {
    this.setCookie(response, token, 'accessToken', 15 * 60 * 1000, '/');
  }
}
