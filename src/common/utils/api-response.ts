import type { Response } from 'express';

export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T | null;
}

/**
 * Shared response helpers so controllers do not repeat the response envelope.
 */
class ApiResponse {
  static ok<T>(res: Response, message = 'Success', data: T | null = null): void {
    res.status(200).json({ success: true, message, data });
  }

  static created<T>(res: Response, message = 'Resource created', data: T | null = null): void {
    res.status(201).json({ success: true, message, data });
  }
}

export default ApiResponse;
