import { randomUUID } from 'node:crypto';

import type { RequestHandler } from 'express';

import { logger } from '../logger.js';

const requestIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Request logging with a request id. Bodies are never logged, and the logger
 * redacts tokens, passwords, OTP codes and emails as a second line of defence.
 */
const loggingMiddleware: RequestHandler = (req, res, next) => {
  if (req.originalUrl === '/favicon.ico') {
    next();
    return;
  }

  const suppliedRequestId = req.header('x-request-id');
  const requestId =
    suppliedRequestId && requestIdPattern.test(suppliedRequestId)
      ? suppliedRequestId
      : randomUUID();
  const startedAt = Date.now();

  res.setHeader('x-request-id', requestId);

  res.on('finish', () => {
    logger.info(
      {
        requestId,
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
