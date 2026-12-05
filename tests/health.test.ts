import request from 'supertest';
import { describe, expect, it } from 'vitest';

import app from '../src/app.js';

describe('GET /health', () => {
  it('returns a healthy response envelope', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.text).toContain('"success":true');
    expect(response.text).toContain('"message":"Service is healthy"');
    expect(response.text).toContain('"status":"ok"');
    expect(response.text).toContain('"uptime"');
  });
});

describe('GET /missing', () => {
  it('returns a JSON 404 envelope', async () => {
    const response = await request(app).get('/missing');

    expect(response.status).toBe(404);
    expect(response.text).toContain('"success":false');
    expect(response.text).toContain('Route not found: GET /missing');
  });
});
