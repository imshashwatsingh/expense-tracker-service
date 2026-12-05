import { Router } from 'express';

import * as healthController from './health.controller.js';

const router = Router();

/**
 * GET /health
 * Liveness probe. Must not depend on the database.
 */
router.get('/', healthController.getHealth);

export default router;
