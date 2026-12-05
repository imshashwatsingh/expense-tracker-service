import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_INTERVAL_MS = 60 * 1000;

export type OtpPurpose = 'verify_email' | 'password_reset';

export const generateOtpCode = (): string => randomInt(0, 1_000_000).toString().padStart(6, '0');

export const hmacOtp = (code: string, secret: string): string =>
  createHmac('sha256', secret).update(code).digest('hex');

export const otpMatches = (code: string, storedHmac: string, secret: string): boolean => {
  const provided = Buffer.from(hmacOtp(code, secret), 'hex');
  const stored = Buffer.from(storedHmac, 'hex');

  return provided.length === stored.length && timingSafeEqual(provided, stored);
};
