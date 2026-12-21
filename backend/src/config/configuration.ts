export default () => ({
  port: parseInt(process.env.PORT || '4000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  database: {
    url: process.env.DATABASE_URL || '',
  },

  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
    host: process.env.REDIS_HOST || '',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || '',
    cacheTtlMs: parseInt(process.env.REDIS_CACHE_TTL_MS || '300000', 10),
  },

  jwt: {
    secret: process.env.JWT_SECRET || '',
    refreshSecret: process.env.REFRESH_JWT_SECRET || '',
    accessExpiration: '15m',
    refreshExpiration: '7d',
  },

  prescription: {
    signingKey: process.env.PRESCRIPTION_SIGNING_KEY || '',
  },

  mfa: {
    encryptionKey: process.env.MFA_ENCRYPTION_KEY || '',
  },

  frontend: {
    origin: process.env.FRONTEND_ORIGIN || 'http://localhost:3000',
  },

  rateLimit: {
    // A dashboard page fans out to ~8-12 API calls. 200/15min logged active
    // users out after a few pages. 1000 is ~66 requests/min per client IP.
    generalMax: parseInt(process.env.RATE_LIMIT_GENERAL_MAX || '1000', 10),
    authMax: parseInt(process.env.RATE_LIMIT_AUTH_MAX || '15', 10),
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
  },

  emailVerification: {
    // When SMTP is not configured, self-registration cannot complete the email
    // verification step. Set EMAIL_VERIFICATION_REQUIRED=false only for
    // deployments that accept auto-verified signups (documented in the report).
    required: process.env.EMAIL_VERIFICATION_REQUIRED !== 'false',
  },

  providers: {
    fiscalization: process.env.FISCALIZATION_PROVIDER || 'stub',
    signature: process.env.SIGNATURE_PROVIDER || 'local',
    sms: process.env.SMS_PROVIDER || 'stub',
    storage: process.env.STORAGE_PROVIDER || 'local',
  },

  pokpay: {
    env: process.env.POKPAY_ENV || 'staging',
    keyId: process.env.POKPAY_KEY_ID || '',
    keySecret: process.env.POKPAY_KEY_SECRET || '',
    merchantId: process.env.POKPAY_MERCHANT_ID || '',
    baseUrl: process.env.POKPAY_ENV === 'production'
      ? 'https://api.pokpay.io'
      : 'https://api-staging.pokpay.io',
  },

  smtp: {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'noreply@kartela.al',
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
  },
  dpt: {
    endpoint: process.env.DPT_ENDPOINT || '',
    certPath: process.env.DPT_CERT_PATH || '',
    keyPath: process.env.DPT_KEY_PATH || '',
    nipt: process.env.DPT_NIPT || '',
    fiscalizationProvider: process.env.FISCALIZATION_PROVIDER || 'stub',
  },
  signature: {
    provider: process.env.SIGNATURE_PROVIDER || 'local',
    signingKey: process.env.PRESCRIPTION_SIGNING_KEY || '',
    certSubject: process.env.PRESCRIPTION_CERT_SUBJECT || '',
  },
  ai: {
    geminiApiKey: process.env.GEMINI_API_KEY || '',
  },
});
