import { Router } from 'express';

import * as healthController from './health.controller.js';

const router = Router();

/**
 * Liveness probe. Must not depend on the database.
 */
router.get('/health', healthController.getHealth);

/**
 * Readiness probe. Pings the database with one retry.
 */
router.get('/ready', healthController.getReady);

export default router;
