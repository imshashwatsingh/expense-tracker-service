import type { NextFunction, Request, Response } from 'express';

import ApiResponse from '../../common/utils/api-response.js';
import * as healthService from './health.service.js';

const getHealth = (_req: Request, res: Response, next: NextFunction): void => {
  try {
    ApiResponse.ok(res, 'Service is healthy', healthService.getHealth());
  } catch (error) {
    next(error);
  }
};

const getReady = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const result = await healthService.checkReady();
    ApiResponse.ok(res, 'Service is ready', result);
  } catch (error) {
    next(error);
  }
};

export { getHealth, getReady };
