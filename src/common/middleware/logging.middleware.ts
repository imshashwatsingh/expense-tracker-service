import { randomUUID } from 'node:crypto';

import type { RequestHandler } from 'express';

import { logger } from '../logger.js';

/**
 * Request logging with a request id. Bodies are never logged, and the logger
 * redacts tokens, passwords, OTP codes and emails as a second line of defence.
 */
const loggingMiddleware: RequestHandler = (req, res, next) => {
  if (req.originalUrl === '/favicon.ico') {
    next();
    return;
  }

  const requestId = req.header('x-request-id') ?? randomUUID();
  const startedAt = Date.now();

  res.setHeader('x-request-id', requestId);

  res.on('finish', () => {
    logger.info(
      {
        requestId,
        method: req.method,
        path: req.originalUrl,
        statusCode: res.statusCode,
        durationMs: Date.now() - startedAt,
      },
      'request completed',
    );
  });

  next();
};

export default loggingMiddleware;
