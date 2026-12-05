import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import app from '../src/app.js';
import { logger } from '../src/common/logger.js';

describe('logger metadata', () => {
  it('omits default hostname and process id metadata', () => {
    const bindings = logger.bindings();

    expect(bindings).not.toHaveProperty('hostname');
    expect(bindings).not.toHaveProperty('pid');
  });

  it('logs a sanitized path and request id', async () => {
    const infoSpy = vi.spyOn(logger, 'info');

    try {
      const response = await request(app)
        .get('/health?email=private@example.com')
        .set('x-request-id', 'private@example.com');

      expect(response.status).toBe(200);
      expect(response.headers['x-request-id']).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
      expect(infoSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          path: '/health',
          requestId: response.headers['x-request-id'],
        }),
        'request completed',
      );
      expect(JSON.stringify(infoSpy.mock.calls)).not.toContain('private@example.com');
    } finally {
      infoSpy.mockRestore();
    }
  });
});
