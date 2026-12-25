import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../src/index.js';
describe('health endpoint', () => it('returns the API status', async () => { const response = await request(app).get('/api/v1/health'); expect(response.status).toBe(200); expect(response.body).toMatchObject({ success: true, data: { status: 'ok' } }); }));
