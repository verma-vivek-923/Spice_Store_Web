import jwt from 'jsonwebtoken'; import { randomUUID } from 'crypto';
import { env } from '../config/env.js'; import { Session, User } from '../models/index.js'; import { fail } from '../lib/http.js';
export async function authenticate(req, _res, next) { try { const token = req.cookies.access_token || req.headers.authorization?.replace('Bearer ', ''); if (!token) throw fail(401, 'AUTH_REQUIRED', 'Sign in is required'); const decoded = jwt.verify(token, env.accessSecret); const session = await Session.findOne({ tokenId: decoded.jti, user: decoded.sub, revokedAt: null }); if (!session) throw fail(401, 'SESSION_REVOKED', 'Your session has ended'); const user = await User.findById(decoded.sub); if (!user?.active) throw fail(401, 'AUTH_REQUIRED', 'Account is unavailable'); req.user = user; req.sessionId = decoded.jti; next(); } catch (e) { next(e.name === 'JsonWebTokenError' || e.name === 'TokenExpiredError' ? fail(401, 'INVALID_SESSION', 'Your session has expired') : e); } }
export const requireRole = (...roles) => (req, _res, next) => roles.includes(req.user?.role) ? next() : next(fail(403, 'FORBIDDEN', 'You do not have access to this resource'));
export function issueSession(res, user) {
  const jti = randomUUID();
  const maxAge = 24 * 60 * 60 * 1000;
  const access = jwt.sign({ sub: user.id, role: user.role, jti }, env.accessSecret, { expiresIn: maxAge / 1000 });
  const refresh = jwt.sign({ sub: user.id, jti }, env.refreshSecret, { expiresIn: env.refreshExpiry });
  const secure = env.nodeEnv === 'production';
  res.cookie('access_token', access, { httpOnly: true, secure, sameSite: 'lax', maxAge });
  res.cookie('refresh_token', refresh, { httpOnly: true, secure, sameSite: 'lax', path: '/api/v1/auth', maxAge: 7 * 24 * 60 * 60 * 1000 });
  const expiresAt = new Date(Math.max(Date.now() + maxAge, jwt.decode(refresh).exp * 1000));
  return { jti, expiresAt };
}
export function clearSession(res) { res.clearCookie('access_token'); res.clearCookie('refresh_token', { path: '/api/v1/auth' }); }
