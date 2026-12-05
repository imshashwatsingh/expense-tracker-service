/**
 * Operational (expected) API error.
 *
 * Services and middleware throw ApiError instances instead of formatting
 * responses themselves. The global error handler turns them into a consistent
 * JSON envelope and leaves unexpected errors as a generic 500.
 */
class ApiError extends Error {
  readonly statusCode: number;
  readonly isOperational: boolean;
  readonly code?: string;

  constructor(statusCode: number, message: string, code?: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.isOperational = true;
    this.code = code;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message = 'Bad request', code?: string): ApiError {
    return new ApiError(400, message, code);
  }

  static unauthorized(message = 'Unauthorized', code?: string): ApiError {
    return new ApiError(401, message, code);
  }

  static forbidden(message = 'Forbidden', code?: string): ApiError {
    return new ApiError(403, message, code);
  }

  static notFound(message = 'Not found', code?: string): ApiError {
    return new ApiError(404, message, code);
  }

  static conflict(message = 'Conflict', code?: string): ApiError {
    return new ApiError(409, message, code);
  }

  static tooManyRequests(message = 'Too many requests', code = 'rate_limited'): ApiError {
    return new ApiError(429, message, code);
  }

  static internal(message = 'Internal server error', code?: string): ApiError {
    return new ApiError(500, message, code);
  }
}

export default ApiError;
