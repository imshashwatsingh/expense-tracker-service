import { eq } from 'drizzle-orm';
import type { RequestHandler } from 'express';

import { verifyAccessToken } from '../../common/utils/jwt.utils.js';
import ApiError from '../../common/utils/api-error.js';
import { db } from '../../db/index.js';
import { users } from '../../db/schema/index.js';
import { toPublicUser } from './auth.types.js';

/**
 * Validates the Bearer access token, reloads the user and rejects tokens whose
 * token_version no longer matches the row (password change or reset).
 */
const authenticate: RequestHandler = async (req, _res, next) => {
  try {
    const header = req.headers.authorization;

    if (!header?.startsWith('Bearer ')) {
      throw ApiError.unauthorized('Authentication required', 'auth_required');
    }

    const token = header.slice('Bearer '.length).trim();

    if (!token) {
      throw ApiError.unauthorized('Authentication required', 'auth_required');
    }

    const { userId, tokenVersion } = verifyAccessToken(token);
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);

    if (!user || !user.isActive) {
      throw ApiError.unauthorized('User not found or disabled', 'user_not_found');
    }

    if (user.tokenVersion !== tokenVersion) {
      throw ApiError.unauthorized('Token is no longer valid', 'token_revoked');
    }

    req.user = toPublicUser(user);
    next();
  } catch (error) {
    next(error);
  }
};

export default authenticate;
