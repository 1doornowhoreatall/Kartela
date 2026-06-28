import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { GoogleAuthService } from './google-auth.service.js';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { LoginRateLimitGuard } from '../../common/guards/login-rate-limit.guard.js';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: Record<string, jest.Mock>;
  let googleAuthService: Record<string, jest.Mock>;
  let mockResponse: any;

  beforeEach(async () => {
    authService = {
      login: jest.fn(),
      register: jest.fn(),
      verifyMfa: jest.fn(),
      generateMfaSetup: jest.fn(),
      enableMfa: jest.fn(),
      disableMfa: jest.fn(),
      refreshToken: jest.fn(),
      forgotPassword: jest.fn(),
      resetPassword: jest.fn(),
      changePassword: jest.fn(),
      verifyEmail: jest.fn(),
      resendVerificationEmail: jest.fn(),
      revokeToken: jest.fn(),
    };

    googleAuthService = {
      authenticateWithGoogle: jest.fn(),
    };

    mockResponse = {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: GoogleAuthService, useValue: googleAuthService },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, def?: any) => {
              if (key === 'nodeEnv') return 'test';
              if (key === 'APP_DOMAIN') return 'kartela.al';
              return def;
            }),
          },
        },
      ],
    })
      .overrideGuard(LoginRateLimitGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('POST /auth/register', () => {
    it('should register a new user and set cookies', async () => {
      const dto = { email: 'test@test.com', password: 'Pass123!', clinic_name: 'Clinic', plan_id: 'plan-1' };
      const result = { user: { id: 'u1', email: dto.email }, accessToken: 'access-tok', refreshToken: 'refresh-tok' };
      authService.register.mockResolvedValue(result);

      const ret = await controller.register(dto as any, mockResponse);

      expect(authService.register).toHaveBeenCalledWith(dto);
      expect(mockResponse.cookie).toHaveBeenCalledTimes(2);
      // Access token and refresh token should be stripped from response
      expect(ret.accessToken).toBeUndefined();
      expect(ret.refreshToken).toBeUndefined();
    });

    it('should register without tokens (no cookies set)', async () => {
      const dto = { email: 'test@test.com', password: 'Pass123!', clinic_name: 'Clinic', plan_id: 'plan-1' };
      authService.register.mockResolvedValue({ user: { id: 'u1' } });

      const ret = await controller.register(dto as any, mockResponse);

      expect(mockResponse.cookie).not.toHaveBeenCalled();
    });
  });

  describe('POST /auth/login', () => {
    it('should login and set cookies for non-MFA user', async () => {
      const dto = { identifier: 'test@test.com', password: 'Pass123!' };
      const result = { user: { id: 'u1' }, accessToken: 'access-tok', refreshToken: 'refresh-tok' };
      authService.login.mockResolvedValue(result);

      const mockReq = {};
      const ret = await controller.login(dto as any, mockReq as any, mockResponse);

      expect(authService.login).toHaveBeenCalledWith(dto);
      expect(mockResponse.cookie).toHaveBeenCalledTimes(2);
      expect(ret.accessToken).toBeUndefined();
      expect(ret.refreshToken).toBeUndefined();
    });

    it('should not set cookies when MFA is required', async () => {
      const dto = { identifier: 'test@test.com', password: 'Pass123!' };
      const result = { mfa_required: true, mfa_token: 'mfa-tok' };
      authService.login.mockResolvedValue(result);

      const mockReq = {};
      const ret = await controller.login(dto as any, mockReq as any, mockResponse);

      expect(mockResponse.cookie).not.toHaveBeenCalled();
      expect(ret.mfa_required).toBe(true);
    });
  });

  describe('POST /auth/mfa/verify', () => {
    it('should verify MFA and set cookies', async () => {
      const dto = { mfa_token: 'mfa-tok', code: '123456' };
      const result = { user: { id: 'u1' }, accessToken: 'access-tok', refreshToken: 'refresh-tok' };
      authService.verifyMfa.mockResolvedValue(result);

      const ret = await controller.verifyMfa(dto as any, mockResponse);

      expect(authService.verifyMfa).toHaveBeenCalledWith(dto);
      expect(mockResponse.cookie).toHaveBeenCalledTimes(2);
    });
  });

  describe('POST /auth/mfa/setup', () => {
    it('should generate MFA setup', async () => {
      authService.generateMfaSetup.mockResolvedValue({ secret: 'BASE32SECRET', qr_url: 'otpauth://...' });

      const result = await controller.setupMfa('user-1');

      expect(authService.generateMfaSetup).toHaveBeenCalledWith('user-1');
      expect(result.secret).toBeDefined();
    });
  });

  describe('POST /auth/mfa/enable', () => {
    it('should enable MFA with valid code', async () => {
      authService.enableMfa.mockResolvedValue({ success: true });

      const result = await controller.enableMfa('user-1', '123456');

      expect(authService.enableMfa).toHaveBeenCalledWith('user-1', '123456');
      expect(result.success).toBe(true);
    });
  });

  describe('POST /auth/mfa/disable', () => {
    it('should disable MFA with code and password', async () => {
      authService.disableMfa.mockResolvedValue({ success: true });

      const result = await controller.disableMfa('user-1', '123456', 'Pass123!');

      expect(authService.disableMfa).toHaveBeenCalledWith('user-1', '123456', 'Pass123!');
    });
  });

  describe('POST /auth/refresh', () => {
    it('should refresh tokens from cookie', async () => {
      const tokens = { accessToken: 'new-access', refreshToken: 'new-refresh' };
      authService.refreshToken.mockResolvedValue(tokens);

      const mockReq = { cookies: { refreshToken: 'old-refresh' } };
      const ret = await controller.refresh(mockReq as any, mockResponse);

      expect(authService.refreshToken).toHaveBeenCalledWith('old-refresh');
      expect(mockResponse.cookie).toHaveBeenCalledTimes(2);
      expect(ret.success).toBe(true);
    });

    it('should throw UnauthorizedException when no refresh token cookie', async () => {
      const mockReq = { cookies: {} };

      await expect(controller.refresh(mockReq as any, mockResponse)).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('POST /auth/forgot-password', () => {
    it('should call forgotPassword', async () => {
      const dto = { email: 'test@test.com' };
      authService.forgotPassword.mockResolvedValue({ success: true });

      const result = await controller.forgotPassword(dto as any) as any;

      expect(authService.forgotPassword).toHaveBeenCalledWith(dto);
      expect(result.success).toBe(true);
    });
  });

  describe('POST /auth/reset-password', () => {
    it('should reset password with valid token', async () => {
      const dto = { token: 'reset-tok', password: 'NewPass123!' };
      authService.resetPassword.mockResolvedValue({ success: true });

      const result = await controller.resetPassword(dto as any);

      expect(authService.resetPassword).toHaveBeenCalledWith(dto);
    });
  });

  describe('POST /auth/change-password', () => {
    it('should change password for authenticated user', async () => {
      const dto = { current_password: 'OldPass!', new_password: 'NewPass123!' };
      authService.changePassword.mockResolvedValue({ success: true });

      const result = await controller.changePassword('user-1', dto as any);

      expect(authService.changePassword).toHaveBeenCalledWith('user-1', dto);
    });
  });

  describe('POST /auth/verify-email', () => {
    it('should verify email with token', async () => {
      authService.verifyEmail.mockResolvedValue({ success: true });

      const result = await controller.verifyEmail('verify-tok');

      expect(authService.verifyEmail).toHaveBeenCalledWith('verify-tok');
    });
  });

  describe('POST /auth/logout', () => {
    it('should revoke token and clear cookies', async () => {
      authService.revokeToken.mockResolvedValue(undefined);

      const result = await controller.logout('user-1', mockResponse);

      expect(authService.revokeToken).toHaveBeenCalledWith('user-1');
      expect(mockResponse.clearCookie).toHaveBeenCalledTimes(2);
      expect(result.success).toBe(true);
    });
  });

  describe('GET /auth/me', () => {
    it('should return current user', async () => {
      const user = { id: 'u1', email: 'test@test.com', role: 'DOCTOR' };

      const result = await controller.me(user);

      expect(result.user).toEqual(user);
    });

    it('should throw UnauthorizedException when no user', async () => {
      await expect(controller.me(null)).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('POST /auth/google', () => {
    it('should authenticate with Google credential', async () => {
      const result = { user: { id: 'u1' }, accessToken: 'access-tok', refreshToken: 'refresh-tok' };
      googleAuthService.authenticateWithGoogle.mockResolvedValue(result);

      const ret = await controller.googleAuth('google-credential', mockResponse);

      expect(googleAuthService.authenticateWithGoogle).toHaveBeenCalledWith('google-credential');
      expect(mockResponse.cookie).toHaveBeenCalledTimes(2);
      expect(ret.accessToken).toBeUndefined();
    });

    it('should throw UnauthorizedException when no credential', async () => {
      await expect(controller.googleAuth('', mockResponse)).rejects.toThrow(UnauthorizedException);
    });
  });
});
