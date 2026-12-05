import { and, desc, eq } from 'drizzle-orm';

import config from '../../config/index.js';
import { emailSender } from '../../common/email/index.js';
import { passwordResetEmail, verificationEmail } from '../../common/email/templates.js';
import {
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_INTERVAL_MS,
  OTP_TTL_MS,
  generateOtpCode,
  hmacOtp,
  type OtpPurpose,
  otpMatches,
} from '../../common/otp/otp.utils.js';
import ApiError from '../../common/utils/api-error.js';
import { logger } from '../../common/logger.js';
import { db } from '../../db/index.js';
import { emailOtps } from '../../db/schema/index.js';

interface OtpUser {
  id: string;
  email: string;
  fullName: string;
}

const requireOtpSecret = (): string => {
  if (!config.otpSecret) {
    throw ApiError.internal('OTP secret is not configured', 'otp_not_configured');
  }

  return config.otpSecret;
};

const sendOtpEmail = async (user: OtpUser, purpose: OtpPurpose, code: string): Promise<void> => {
  const template = purpose === 'verify_email' ? verificationEmail(code) : passwordResetEmail(code);

  await emailSender.send({
    to: user.email,
    ...template,
  });
};

export const issueOtp = async (user: OtpUser, purpose: OtpPurpose): Promise<void> => {
  const [latest] = await db
    .select({ createdAt: emailOtps.createdAt })
    .from(emailOtps)
    .where(and(eq(emailOtps.userId, user.id), eq(emailOtps.purpose, purpose)))
    .orderBy(desc(emailOtps.createdAt))
    .limit(1);

  if (latest && Date.now() - latest.createdAt.getTime() < OTP_RESEND_INTERVAL_MS) {
    throw ApiError.tooManyRequests('Wait before requesting another code', 'otp_resend_too_soon');
  }

  const code = generateOtpCode();
  const codeHmac = hmacOtp(code, requireOtpSecret());

  // One active code per user and purpose.
  await db
    .delete(emailOtps)
    .where(and(eq(emailOtps.userId, user.id), eq(emailOtps.purpose, purpose)));

  const [created] = await db
    .insert(emailOtps)
    .values({
      userId: user.id,
      purpose,
      codeHmac,
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    })
    .returning({ id: emailOtps.id });

  try {
    await sendOtpEmail(user, purpose, code);
  } catch (error) {
    if (created) {
      await db.delete(emailOtps).where(eq(emailOtps.id, created.id));
    }
    logger.error({ err: error, purpose }, 'Failed to send OTP email');
    throw ApiError.internal('Could not send the verification email', 'email_send_failed');
  }
};

export const verifyOtp = async (
  userId: string,
  purpose: OtpPurpose,
  code: string,
): Promise<void> => {
  const [otp] = await db
    .select()
    .from(emailOtps)
    .where(and(eq(emailOtps.userId, userId), eq(emailOtps.purpose, purpose)))
    .orderBy(desc(emailOtps.createdAt))
    .limit(1);

  if (!otp || otp.consumedAt) {
    throw ApiError.badRequest('Invalid or expired code', 'otp_invalid');
  }

  if (otp.attempts >= OTP_MAX_ATTEMPTS) {
    throw ApiError.tooManyRequests('Too many incorrect attempts', 'otp_locked');
  }

  if (otp.expiresAt.getTime() <= Date.now()) {
    await db.delete(emailOtps).where(eq(emailOtps.id, otp.id));
    throw ApiError.badRequest('Invalid or expired code', 'otp_expired');
  }

  if (!otpMatches(code, otp.codeHmac, requireOtpSecret())) {
    const attempts = otp.attempts + 1;
    await db.update(emailOtps).set({ attempts }).where(eq(emailOtps.id, otp.id));

    if (attempts >= OTP_MAX_ATTEMPTS) {
      throw ApiError.tooManyRequests('Too many incorrect attempts', 'otp_locked');
    }

    throw ApiError.badRequest('Invalid or expired code', 'otp_invalid');
  }

  await db.update(emailOtps).set({ consumedAt: new Date() }).where(eq(emailOtps.id, otp.id));
};
