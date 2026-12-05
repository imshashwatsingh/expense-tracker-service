import jwt, { type SignOptions } from 'jsonwebtoken';

import config from '../../config/index.js';
import ApiError from '../utils/api-error.js';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

interface VerifiedToken {
  userId: string;
  tokenVersion: number;
}

type TokenType = 'access' | 'refresh';

const sign = (
  userId: string,
  tokenVersion: number,
  type: TokenType,
  secret: string,
  expiresIn: string,
): string =>
  jwt.sign({ sub: userId, ver: tokenVersion, type }, secret, {
    expiresIn: expiresIn as SignOptions['expiresIn'],
  });

const verify = (token: string, secret: string, expectedType: TokenType): VerifiedToken => {
  try {
    const decoded = jwt.verify(token, secret);

    if (
      typeof decoded === 'string' ||
      decoded.type !== expectedType ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.ver !== 'number'
    ) {
      throw new Error('Unexpected token payload');
    }

    return { userId: decoded.sub, tokenVersion: decoded.ver };
  } catch {
    throw ApiError.unauthorized('Invalid or expired token', 'invalid_token');
  }
};

export const issueTokenPair = (userId: string, tokenVersion: number): TokenPair => ({
  accessToken: sign(
    userId,
    tokenVersion,
    'access',
    config.jwtAccessSecret,
    config.jwtAccessExpiresIn,
  ),
  refreshToken: sign(
    userId,
    tokenVersion,
    'refresh',
    config.jwtRefreshSecret,
    config.jwtRefreshExpiresIn,
  ),
});

export const verifyAccessToken = (token: string): VerifiedToken =>
  verify(token, config.jwtAccessSecret, 'access');

export const verifyRefreshToken = (token: string): VerifiedToken =>
  verify(token, config.jwtRefreshSecret, 'refresh');
