import request from 'supertest';
import { describe, expect, it } from 'vitest';

import app from '../src/app.js';

interface ErrorEnvelope {
  success: boolean;
  message?: string;
  code?: string;
}

describe('auth request validation', () => {
  it('rejects a registration without required fields', async () => {
    const response = await request(app).post('/api/auth/register').send({});
    const body = response.body as ErrorEnvelope;

    expect(response.status).toBe(400);
    expect(body.success).toBe(false);
    expect(body.code).toBe('validation_error');
  });

  it('rejects a login with a malformed email', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: 'secret' });
    const body = response.body as ErrorEnvelope;

    expect(response.status).toBe(400);
    expect(body.code).toBe('validation_error');
  });

  it('rejects a protected route without a token', async () => {
    const response = await request(app).get('/api/auth/me');
    const body = response.body as ErrorEnvelope;

    expect(response.status).toBe(401);
    expect(body.code).toBe('auth_required');
  });

  it('rejects an unknown auth route with a JSON 404', async () => {
    const response = await request(app).get('/api/auth/unknown');
    const body = response.body as ErrorEnvelope;

    expect(response.status).toBe(404);
    expect(body.success).toBe(false);
  });
});
