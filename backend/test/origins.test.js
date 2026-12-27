import { afterEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../src/index.js';
import { env, parseAllowedOrigins } from '../src/config/env.js';

const frontend = 'https://spice-store-web-peach.vercel.app';
const originalOrigins = [...env.allowedOrigins];
afterEach(() => { env.allowedOrigins.splice(0, env.allowedOrigins.length, ...originalOrigins); });

describe('trusted origins', () => {
  it('normalizes configured whitespace and trailing slashes without accepting paths or wildcards', () => {
    expect(parseAllowedOrigins(` http://localhost:5173 , ${frontend}/ `)).toEqual(['http://localhost:5173', frontend]);
    for (const value of ['*', 'null', 'https://example.com/path', 'https://user@example.com', 'https://example.com,']) {
      expect(() => parseAllowedOrigins(value)).toThrow();
    }
  });

  it('allows only configured origins for preflight and all authentication routes', async () => {
    env.allowedOrigins.splice(0, env.allowedOrigins.length, ...parseAllowedOrigins(`http://localhost:5173, ${frontend}/`));
    const preflight = await request(app).options('/api/v1/auth/login').set('Origin', frontend).set('Access-Control-Request-Method', 'POST').set('Access-Control-Request-Headers', 'content-type');
    expect(preflight.status).toBe(204);
    expect(preflight.headers['access-control-allow-origin']).toBe(frontend);
    expect(preflight.headers['access-control-allow-credentials']).toBe('true');
    for (const path of ['/api/v1/auth/login', '/api/v1/auth/register', '/api/v1/auth/refresh', '/api/v1/auth/logout', '/api/v1/admin/dashboard']) {
      const allowed = await request(app).post(path).set('Origin', frontend).send({});
      expect(allowed.body.error?.code).not.toBe('CORS_FORBIDDEN');
      const denied = await request(app).post(path).set('Origin', 'https://spice-store-web-peach.vercel.app.attacker.example').send({});
      expect(denied.status).toBe(403);
      expect(denied.body.error.code).toBe('CORS_FORBIDDEN');
    }
  });
});
