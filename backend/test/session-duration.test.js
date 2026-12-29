import { expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import { issueSession } from '../src/middlewares/auth.js';

it('keeps access valid for one day and retains the session through refresh expiry', () => {
  const res = { cookie: vi.fn() };
  const start = Date.now();
  const session = issueSession(res, { id: 'customer-id', role: 'CUSTOMER' });
  const [, token, options] = res.cookie.mock.calls.find(([name]) => name === 'access_token');
  const claims = jwt.decode(token);
  expect(claims.exp - claims.iat).toBe(86400);
  expect(options.maxAge).toBe(86400000);
  expect(session.expiresAt.getTime()).toBeGreaterThanOrEqual(start + 86400000);
  const [, refresh] = res.cookie.mock.calls.find(([name]) => name === 'refresh_token');
  expect(session.expiresAt.getTime()).toBeGreaterThanOrEqual(jwt.decode(refresh).exp * 1000);
});
