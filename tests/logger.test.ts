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

  it('logs a sanitized path without request IDs', async () => {
    const infoSpy = vi.spyOn(logger, 'info');

    try {
      const response = await request(app)
        .get('/health?email=private@example.com')
        .set('x-request-id', 'private@example.com');

      expect(response.status).toBe(200);
      expect(response.headers).not.toHaveProperty('x-request-id');
      expect(infoSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          path: '/health',
        }),
        'request completed',
      );
      expect(JSON.stringify(infoSpy.mock.calls)).not.toContain('requestId');
      expect(JSON.stringify(infoSpy.mock.calls)).not.toContain('private@example.com');
    } finally {
      infoSpy.mockRestore();
    }
  });
});
