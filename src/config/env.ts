import 'dotenv/config';
import { z } from 'zod';

const csv = z
  .string()
  .optional()
  .transform((value) =>
    (value ?? '')
      .split(',')
      .map((entry) => entry.trim())
      .filter(Boolean),
  );

// z.coerce.boolean() treats "false" as true, so parse the two accepted values explicitly.
const booleanFromEnv = z.enum(['true', 'false']).transform((value) => value === 'true');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),

    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    DATABASE_URL_UNPOOLED: z.string().min(1).optional(),
    DB_SSL: booleanFromEnv.default(true),

    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
    JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
    JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),

    GOOGLE_CLIENT_IDS: csv,
    CORS_ORIGINS: csv,

    EMAIL_PROVIDER: z.enum(['console', 'resend', 'smtp']).optional(),
    EMAIL_FROM: z.string().email().optional(),
    RESEND_API_KEY: z.string().optional(),
    SMTP_URL: z.string().optional(),
    OTP_SECRET: z.string().min(32, 'OTP_SECRET must be at least 32 characters').optional(),
    REQUIRE_EMAIL_VERIFICATION: booleanFromEnv.default(true),

    LOG_LEVEL: z
      .enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal', 'silent'])
      .default('info'),
    API_BASE_URL: z.string().url().optional(),
  })
  .superRefine((env, ctx) => {
    if (env.EMAIL_PROVIDER && !env.EMAIL_FROM) {
      ctx.addIssue({
        code: 'custom',
        path: ['EMAIL_FROM'],
        message: 'EMAIL_FROM is required when EMAIL_PROVIDER is set',
      });
    }

    if (env.EMAIL_PROVIDER && !env.OTP_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['OTP_SECRET'],
        message: 'OTP_SECRET is required when EMAIL_PROVIDER is set',
      });
    }

    if (env.EMAIL_PROVIDER === 'resend' && !env.RESEND_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['RESEND_API_KEY'],
        message: 'RESEND_API_KEY is required when EMAIL_PROVIDER=resend',
      });
    }

    if (env.EMAIL_PROVIDER === 'smtp' && !env.SMTP_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['SMTP_URL'],
        message: 'SMTP_URL is required when EMAIL_PROVIDER=smtp',
      });
    }

    if (env.NODE_ENV === 'production' && env.GOOGLE_CLIENT_IDS.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['GOOGLE_CLIENT_IDS'],
        message: 'At least one GOOGLE_CLIENT_IDS entry is required in production',
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('\n');

  console.error(`Invalid environment configuration:\n${details}`);
  process.exit(1);
}

export const env = parsed.data;
