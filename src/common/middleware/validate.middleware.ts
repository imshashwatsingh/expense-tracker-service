import type { RequestHandler } from 'express';
import { type ZodError, type ZodType } from 'zod';

import ApiError from '../utils/api-error.js';

export const formatZodError = (error: ZodError): string =>
  error.issues.map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`).join('; ');

export const validate =
  (schema: ZodType): RequestHandler =>
  (req, _res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      next(ApiError.badRequest(formatZodError(result.error), 'validation_error'));
      return;
    }

    req.body = result.data;
    next();
  };
