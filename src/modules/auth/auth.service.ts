import { and, eq } from 'drizzle-orm';

import { features } from '../../config/features.js';
import { logger } from '../../common/logger.js';
import ApiError from '../../common/utils/api-error.js';
import { issueTokenPair, type TokenPair } from '../../common/utils/jwt.utils.js';
import {
  getDummyPasswordHash,
  hashPassword,
  verifyPassword,
} from '../../common/utils/password.utils.js';
import { db } from '../../db/index.js';
import { oauthAccounts, users, type User } from '../../db/schema/index.js';
import { toPublicUser, type PublicUser } from './auth.types.js';
import { verifyGoogleIdToken } from './google.service.js';
import { issueOtp, verifyOtp } from './otp.service.js';

export interface SessionResult extends TokenPair {
  user: PublicUser;
}

export interface RegisterResult {
  user: PublicUser;
  requiresEmailVerification: boolean;
  accessToken?: string;
  refreshToken?: string;
}

const findUserByEmail = async (email: string): Promise<User | undefined> => {
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return user;
};

const findUserById = async (id: string): Promise<User | undefined> => {
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return user;
};

const markLogin = async (userId: string): Promise<User> => {
  const [updated] = await db
    .update(users)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning();

  if (!updated) {
    throw ApiError.unauthorized('User not found', 'user_not_found');
  }

  return updated;
};

const createSession = (user: User): SessionResult => ({
  user: toPublicUser(user),
  ...issueTokenPair(user.id, user.tokenVersion),
});

export const register = async (input: {
  fullName: string;
  email: string;
  password: string;
}): Promise<RegisterResult> => {
  if (!features.passwordAuth) {
    throw ApiError.forbidden('Password sign-up is disabled', 'password_auth_disabled');
  }

  const existing = await findUserByEmail(input.email);

  if (existing) {
    throw ApiError.conflict('Email already in use', 'email_in_use');
  }

  const passwordHash = await hashPassword(input.password);
  const [user] = await db
    .insert(users)
    .values({
      email: input.email,
      fullName: input.fullName,
      passwordHash,
      ...(features.requireEmailVerification ? {} : { emailVerifiedAt: new Date() }),
    })
    .returning();

  if (!user) {
    throw ApiError.internal('Could not create the user');
  }

  if (features.requireEmailVerification) {
    try {
      await issueOtp(user, 'verify_email');
    } catch (error) {
      // The account exists and the user can request another code.
      logger.error({ err: error, userId: user.id }, 'Could not send the verification email');
    }

    return { user: toPublicUser(user), requiresEmailVerification: true };
  }

  const loggedIn = await markLogin(user.id);
  const session = createSession(loggedIn);

  return {
    user: session.user,
    requiresEmailVerification: false,
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
  };
};

export const verifyEmail = async (input: {
  email: string;
  code: string;
}): Promise<SessionResult> => {
  const user = await findUserByEmail(input.email);

  if (!user) {
    throw ApiError.badRequest('Invalid or expired code', 'otp_invalid');
  }

  if (!user.isActive) {
    throw ApiError.forbidden('Account is disabled', 'account_disabled');
  }

  await verifyOtp(user.id, 'verify_email', input.code);

  const [updated] = await db
    .update(users)
    .set({
      emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
      lastLoginAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id))
    .returning();

  if (!updated) {
    throw ApiError.internal('Could not verify the account');
  }

  return createSession(updated);
};

export const resendVerificationCode = async (email: string): Promise<void> => {
  const user = await findUserByEmail(email);

  // Unknown or already verified addresses get the same generic response.
  if (!user || user.emailVerifiedAt || !user.isActive) {
    return;
  }

  try {
    await issueOtp(user, 'verify_email');
  } catch (error) {
    // Never reveal whether the account exists through throttle differences.
    logger.warn({ err: error, userId: user.id }, 'Verification code request was not sent');
  }
};

export const login = async (input: { email: string; password: string }): Promise<SessionResult> => {
  if (!features.passwordAuth) {
    throw ApiError.forbidden('Password login is disabled', 'password_auth_disabled');
  }

  const user = await findUserByEmail(input.email);
  const passwordHash = user?.passwordHash ?? (await getDummyPasswordHash());
  const passwordValid = await verifyPassword(passwordHash, input.password);

  if (!user || !user.passwordHash || !passwordValid) {
    throw ApiError.unauthorized('Invalid email or password', 'invalid_credentials');
  }

  if (!user.isActive) {
    throw ApiError.forbidden('Account is disabled', 'account_disabled');
  }

  if (features.requireEmailVerification && !user.emailVerifiedAt) {
    throw ApiError.forbidden('Email is not verified', 'email_not_verified');
  }

  const loggedIn = await markLogin(user.id);
  return createSession(loggedIn);
};

export const refreshSession = async (refreshToken: string): Promise<TokenPair> => {
  const { verifyRefreshToken } = await import('../../common/utils/jwt.utils.js');
  const decoded = verifyRefreshToken(refreshToken);
  const user = await findUserById(decoded.userId);

  if (!user || !user.isActive) {
    throw ApiError.unauthorized('User not found or disabled', 'user_not_found');
  }

  if (user.tokenVersion !== decoded.tokenVersion) {
    throw ApiError.unauthorized('Refresh token is no longer valid', 'token_revoked');
  }

  return issueTokenPair(user.id, user.tokenVersion);
};

export const forgotPassword = async (email: string): Promise<void> => {
  if (!features.requireEmailVerification) {
    return;
  }

  const user = await findUserByEmail(email);

  // Same response for unknown addresses.
  if (!user || !user.isActive) {
    return;
  }

  try {
    await issueOtp(user, 'password_reset');
  } catch (error) {
    logger.warn({ err: error, userId: user.id }, 'Password reset code was not sent');
  }
};

export const resetPassword = async (input: {
  email: string;
  code: string;
  newPassword: string;
}): Promise<PublicUser> => {
  const user = await findUserByEmail(input.email);

  if (!user) {
    throw ApiError.badRequest('Invalid or expired code', 'otp_invalid');
  }

  if (!user.isActive) {
    throw ApiError.forbidden('Account is disabled', 'account_disabled');
  }

  await verifyOtp(user.id, 'password_reset', input.code);

  const passwordHash = await hashPassword(input.newPassword);
  const [updated] = await db
    .update(users)
    .set({
      passwordHash,
      emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
      tokenVersion: user.tokenVersion + 1,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id))
    .returning();

  if (!updated) {
    throw ApiError.internal('Could not reset the password');
  }

  return toPublicUser(updated);
};

export const changePassword = async (
  userId: string,
  input: { currentPassword?: string; newPassword: string },
): Promise<SessionResult> => {
  const user = await findUserById(userId);

  if (!user || !user.isActive) {
    throw ApiError.unauthorized('User not found or disabled', 'user_not_found');
  }

  if (user.passwordHash) {
    if (!input.currentPassword) {
      throw ApiError.badRequest('Current password is required', 'current_password_required');
    }

    const valid = await verifyPassword(user.passwordHash, input.currentPassword);

    if (!valid) {
      throw ApiError.unauthorized('Current password is incorrect', 'invalid_password');
    }
  }

  const passwordHash = await hashPassword(input.newPassword);
  const tokenVersion = user.tokenVersion + 1;
  const [updated] = await db
    .update(users)
    .set({ passwordHash, tokenVersion, updatedAt: new Date() })
    .where(eq(users.id, user.id))
    .returning();

  if (!updated) {
    throw ApiError.internal('Could not update the password');
  }

  return createSession(updated);
};

export const signInWithGoogle = async (idToken: string): Promise<SessionResult> => {
  if (!features.googleAuth) {
    throw ApiError.forbidden('Google sign-in is disabled', 'google_auth_disabled');
  }

  const profile = await verifyGoogleIdToken(idToken);

  if (!profile.emailVerified) {
    throw ApiError.unauthorized('Google email is not verified', 'google_email_unverified');
  }

  const [linked] = await db
    .select({ user: users })
    .from(oauthAccounts)
    .innerJoin(users, eq(oauthAccounts.userId, users.id))
    .where(
      and(eq(oauthAccounts.provider, 'google'), eq(oauthAccounts.providerAccountId, profile.sub)),
    )
    .limit(1);

  if (linked) {
    if (!linked.user.isActive) {
      throw ApiError.forbidden('Account is disabled', 'account_disabled');
    }

    const loggedIn = await markLogin(linked.user.id);
    return createSession(loggedIn);
  }

  const existing = await findUserByEmail(profile.email);

  let userId: string;

  if (existing) {
    if (!existing.isActive) {
      throw ApiError.forbidden('Account is disabled', 'account_disabled');
    }

    // An unverified password never proved ownership of the address, so drop it.
    const passwordHash = existing.emailVerifiedAt ? existing.passwordHash : null;

    const [updated] = await db
      .update(users)
      .set({
        emailVerifiedAt: existing.emailVerifiedAt ?? new Date(),
        passwordHash,
        avatarUrl: existing.avatarUrl ?? profile.picture ?? null,
        lastLoginAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(users.id, existing.id))
      .returning();

    if (!updated) {
      throw ApiError.internal('Could not link the Google account');
    }

    userId = updated.id;
  } else {
    const fullName = profile.name?.trim() || profile.email.split('@')[0] || 'Google user';
    const [created] = await db
      .insert(users)
      .values({
        email: profile.email,
        fullName,
        emailVerifiedAt: new Date(),
        avatarUrl: profile.picture ?? null,
        lastLoginAt: new Date(),
      })
      .returning();

    if (!created) {
      throw ApiError.internal('Could not create the user');
    }

    userId = created.id;
  }

  await db.insert(oauthAccounts).values({
    userId,
    provider: 'google',
    providerAccountId: profile.sub,
    email: profile.email,
  });

  const user = await findUserById(userId);

  if (!user) {
    throw ApiError.internal('Could not load the linked user');
  }

  return createSession(user);
};
