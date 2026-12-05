import type { ErrorRequestHandler } from 'express';

import ApiError from '../utils/api-error.js';

/**
 * Global error handler.
 *
 * Must be registered last in the Express app, after all routes.
 */
const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ApiError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
    return;
  }

  console.error('Unhandled error:', error);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
  });
};

export default errorHandler;
