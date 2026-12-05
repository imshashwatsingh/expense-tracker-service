import type { RequestHandler } from 'express';

import { logger } from '../logger.js';

/**
 * Request logging. Bodies are never logged, and the logger
 * redacts tokens, passwords, OTP codes and emails as a second line of defence.
 */
const loggingMiddleware: RequestHandler = (req, res, next) => {
  if (req.originalUrl === '/favicon.ico') {
    next();
    return;
  }

  const startedAt = Date.now();

  res.on('finish', () => {
    logger.info(
      {
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        durationMs: Date.now() - startedAt,
      },
      'request completed',
    );
  });

  next();
};

export default loggingMiddleware;
