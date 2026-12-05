import type { ErrorRequestHandler } from 'express';

import { logger } from '../logger.js';
import ApiError from '../utils/api-error.js';

/**
 * Global error handler.
 *
 * Must be registered last in the Express app, after all routes.
 */
const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  if (error instanceof ApiError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
      ...(error.code === undefined ? {} : { code: error.code }),
    });
    return;
  }

  logger.error(
    {
      err: error,
      method: req.method,
      path: req.originalUrl,
    },
    'Unhandled error',
  );

  res.status(500).json({
    success: false,
    message: 'Internal server error',
  });
};

export default errorHandler;
