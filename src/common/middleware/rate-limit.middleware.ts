import { ipKeyGenerator, rateLimit } from 'express-rate-limit';

import config from '../../config/index.js';

const isTest = (): boolean => config.isTest;

export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: isTest,
  handler: (_req, res) => {
    res.status(429).json({ success: false, message: 'Too many requests', code: 'rate_limited' });
  },
});

const emailFromBody = (body: unknown): string => {
  if (
    typeof body === 'object' &&
    body !== null &&
    'email' in body &&
    typeof (body as { email?: unknown }).email === 'string'
  ) {
    return (body as { email: string }).email.trim().toLowerCase();
  }

  return 'unknown';
};

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: isTest,
  handler: (_req, res) => {
    res.status(429).json({ success: false, message: 'Too many requests', code: 'rate_limited' });
  },
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: isTest,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip ?? '')}:${emailFromBody(req.body)}`,
  handler: (_req, res) => {
    res
      .status(429)
      .json({ success: false, message: 'Too many login attempts', code: 'rate_limited' });
  },
});

export const otpRequestLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: isTest,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip ?? '')}:${emailFromBody(req.body)}`,
  handler: (_req, res) => {
    res
      .status(429)
      .json({ success: false, message: 'Too many code requests', code: 'rate_limited' });
  },
});
