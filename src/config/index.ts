import { env } from './env.js';

const config = {
  nodeEnv: env.NODE_ENV,
  isProduction: env.NODE_ENV === 'production',
  isTest: env.NODE_ENV === 'test',
  port: env.PORT,

  databaseUrl: env.DATABASE_URL,
  databaseUrlUnpooled: env.DATABASE_URL_UNPOOLED ?? env.DATABASE_URL,
  dbSsl: env.DB_SSL,

  jwtAccessSecret: env.JWT_ACCESS_SECRET,
  jwtRefreshSecret: env.JWT_REFRESH_SECRET,
  jwtAccessExpiresIn: env.JWT_ACCESS_EXPIRES_IN,
  jwtRefreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN,

  googleClientIds: env.GOOGLE_CLIENT_IDS,
  corsOrigins: env.CORS_ORIGINS,

  emailProvider: env.EMAIL_PROVIDER ?? null,
  emailFrom: env.EMAIL_FROM ?? null,
  resendApiKey: env.RESEND_API_KEY ?? null,
  smtpUrl: env.SMTP_URL ?? null,
  otpSecret: env.OTP_SECRET ?? null,
  requireEmailVerification: env.REQUIRE_EMAIL_VERIFICATION && env.EMAIL_PROVIDER !== undefined,

  logLevel: env.LOG_LEVEL,
  apiBaseUrl: env.API_BASE_URL ?? null,
} as const;

export default config;
