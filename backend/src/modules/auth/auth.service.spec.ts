import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { JwtService } from '@nestjs/jwt';
import { ConflictException, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { EmailService } from '../email/email.service.js';
import { AuditService } from '../audit/audit.service.js';
import { RedisService } from '../../redis/redis.service.js';
import * as bcrypt from 'bcrypt';
import { authenticator } from 'otplib';
import * as crypto from 'node:crypto';

jest.mock('bcrypt');

describe('AuthService', () => {
  let service: AuthService;
  let mockPrisma: any;
  let mockJwt: any;
  let mockRedis: any;

  const mockUser = {
    id: 'user-uuid-1',
    email: 'test@clinic.al',
    first_name: 'Test',
    last_name: 'User',
    role: 'CLINIC_OWNER',
    tenant_id: 'tenant-uuid-1',
    password_hash: '$2b$10$hashedpassword',
    is_active: true,
    mfa_enabled: false,
    mfa_secret: null,
    failed_login_attempts: 0,
    lockout_until: null,
    refresh_token_hash: null,
  };

  beforeEach(async () => {
    (bcrypt.compare as jest.Mock).mockReset();
    (bcrypt.hash as jest.Mock).mockReset().mockResolvedValue('hashed-value');

    mockPrisma = {
      runWithoutRls: jest.fn().mockImplementation((fn) => fn({
        user: {
          findUnique: jest.fn(),
          findFirst: jest.fn(),
          create: jest.fn(),
          update: jest.fn(),
          updateMany: jest.fn(),
        },
        tenant: {
          create: jest.fn(),
        },
      })),
    };

    mockJwt = {
      sign: jest.fn().mockReturnValue('mock-jwt-token'),
      verify: jest.fn(),
    };

    mockRedis = {
      recordLoginFailure: jest.fn().mockResolvedValue({ allowed: true, retryAfter: 0 }),
      clearLoginFailures: jest.fn().mockResolvedValue(undefined),
      getLoginAccountStatus: jest.fn().mockResolvedValue({ allowed: true, retryAfter: 0 }),
      reserveLoginAttempt: jest.fn().mockResolvedValue({ allowed: true, retryAfter: 0, epoch: 0 }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwt },
        {
          provide: EmailService,
          useValue: {
            sendVerificationEmail: jest.fn().mockResolvedValue(undefined),
            sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'jwt.refreshSecret') return 'test-refresh-secret-min-32-chars-long';
              if (key === 'mfa.encryptionKey') return 'test-mfa-key';
              return undefined;
            }),
          },
        },
        {
          provide: AuditService,
          useValue: {
            log: jest.fn().mockResolvedValue(undefined),
          },
        },
        { provide: RedisService, useValue: mockRedis },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => jest.restoreAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('register', () => {
    it('should throw ConflictException if email already exists', async () => {
      const tx = mockPrisma.runWithoutRls.mock.calls[0]?.[1]?.({}) ?? (
        await mockPrisma.runWithoutRls.mock.results[0]?.value
      );
      const userFindUnique = jest.fn().mockResolvedValue({ id: 'existing' });
      mockPrisma.runWithoutRls.mockImplementationOnce((fn: any) =>
        fn({ user: { findUnique: userFindUnique } }),
      );

      const dto: RegisterDto = {
        email: 'existing@clinic.al',
        password: 'SecurePass123!',
        first_name: 'Test',
        last_name: 'User',
        clinic_name: 'Test Clinic',
        accept_terms: true,
        fiscal_code: 'F12345678A',
        phone: '+355691234567',
      };

      await expect(service.register(dto)).rejects.toThrow(ConflictException);
    });

    it('should successfully register a new user and return tokens', async () => {
      const userTx = {
        user: {
          findUnique: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue(mockUser),
          update: jest.fn().mockResolvedValue(mockUser),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        tenant: { create: jest.fn().mockResolvedValue({ id: 'tenant-uuid-1', name: 'Test Clinic' }) },
      };
      mockPrisma.runWithoutRls = jest.fn().mockImplementation((fn: any) => fn(userTx));

      const dto: RegisterDto = {
        email: 'new@clinic.al',
        password: 'SecurePass123!',
        first_name: 'Test',
        last_name: 'User',
        clinic_name: 'Test Clinic',
        accept_terms: true,
        fiscal_code: 'F12345678A',
        phone: '+355691234567',
      };

      const result = await service.register(dto);

      expect(result.accessToken).toBeDefined();
      expect(result.refreshToken).toBeDefined();
      expect(result.user.email).toBe('test@clinic.al');
    });
  });

  describe('login', () => {
    it('should throw UnauthorizedException for non-existent user', async () => {
      const userTx = {
        user: { findUnique: jest.fn().mockResolvedValue(null), update: jest.fn(), updateMany: jest.fn() },
        tenant: { findUnique: jest.fn().mockResolvedValue(null) },
      };
      mockPrisma.runWithoutRls = jest.fn().mockImplementation((fn: any) => fn(userTx));

      const dto: LoginDto = { identifier: 'nonexistent@clinic.al', password: 'password' };
      await expect(service.login(dto)).rejects.toThrow(UnauthorizedException);
      expect(mockRedis.recordLoginFailure).toHaveBeenCalledWith('nonexistent@clinic.al', 0);
    });

    it('should throw UnauthorizedException for incorrect password', async () => {
      const userTx = {
        user: { findUnique: jest.fn().mockResolvedValue(mockUser), update: jest.fn(), updateMany: jest.fn() },
        tenant: { findUnique: jest.fn().mockResolvedValue({ id: 'tenant-uuid-1', email_verified: true }) },
      };
      mockPrisma.runWithoutRls = jest.fn().mockImplementation((fn: any) => fn(userTx));
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      const dto: LoginDto = { identifier: '  Test@Clinic.AL ', password: 'WrongPassword' };
      await expect(service.login(dto)).rejects.toThrow(UnauthorizedException);
      expect(mockRedis.recordLoginFailure).toHaveBeenCalledWith('test@clinic.al', 0);
    });

    it('should clear account failures after a successful login', async () => {
      const userTx = {
        user: {
          findUnique: jest.fn().mockResolvedValue(mockUser),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        tenant: {
          findUnique: jest.fn().mockResolvedValue({ id: 'tenant-uuid-1', email_verified: true }),
        },
      };
      mockPrisma.runWithoutRls = jest.fn().mockImplementation((fn: any) => fn(userTx));
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-refresh-token');

      await service.login({ identifier: 'Test@Clinic.AL', password: 'CorrectPassword' });

      expect(mockRedis.clearLoginFailures).toHaveBeenCalledWith('test@clinic.al');
    });

    it('rejects before user lookup when the atomic account reservation is exhausted', async () => {
      mockRedis.reserveLoginAttempt.mockResolvedValueOnce({ allowed: false, retryAfter: 42, epoch: 0 });
      const findUnique = jest.fn();
      mockPrisma.runWithoutRls = jest.fn().mockImplementation((fn: any) => fn({ user: { findUnique } }));

      await expect(service.login({ identifier: 'test@clinic.al', password: 'password' }))
        .rejects.toMatchObject({ status: 429 });
      expect(findUnique).not.toHaveBeenCalled();
    });
  });

  describe('MFA login throttling', () => {
    it('should record a failed MFA code against the normalized login account', async () => {
      const mfaUser = {
        ...mockUser,
        mfa_enabled: true,
        mfa_secret: encryptSecretForTest('JBSWY3DPEHPK3PXP', 'test-mfa-key'),
        mfa_recovery_codes: [],
      };
      const userTx = {
        user: { findUnique: jest.fn().mockResolvedValue(mfaUser) },
      };
      mockPrisma.runWithoutRls = jest.fn().mockImplementation((fn: any) => fn(userTx));
      mockJwt.verify.mockReturnValue({
        sub: mockUser.id,
        mfa_pending: true,
        login_identifier: ' Test@Clinic.AL ',
      });
      jest.spyOn(authenticator, 'verify').mockReturnValue(false);

      await expect(service.verifyMfa({ temp_token: 'valid-temp-token', code: '000000' }))
        .rejects.toThrow(UnauthorizedException);
      expect(mockRedis.recordLoginFailure).toHaveBeenCalledWith('test@clinic.al', 0);
    });
  });

  describe('forgotPassword', () => {
    it('should return success message even for non-existent email (prevent enumeration)', async () => {
      const userTx = { user: { findUnique: jest.fn().mockResolvedValue(null), update: jest.fn(), updateMany: jest.fn() } };
      mockPrisma.runWithoutRls = jest.fn().mockImplementation((fn: any) => fn(userTx));

      const result = await service.forgotPassword({ email: 'nonexistent@clinic.al' });
      expect(result.message).toContain('If an account exists');
    });
  });

  describe('resetPassword', () => {
    it('should throw BadRequestException for invalid token', async () => {
      const userTx = { user: { findFirst: jest.fn().mockResolvedValue(null), update: jest.fn(), updateMany: jest.fn() } };
      mockPrisma.runWithoutRls = jest.fn().mockImplementation((fn: any) => fn(userTx));

      await expect(
        service.resetPassword({ token: 'invalid-token', password: 'NewPass123!' }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});

function encryptSecretForTest(secret: string, keyString: string): string {
  const iv = crypto.randomBytes(12);
  const key = crypto.createHash('sha256').update(keyString).digest();
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  let encrypted = cipher.update(secret, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return `${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${encrypted}`;
}
