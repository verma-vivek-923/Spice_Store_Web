import { Router } from 'express'; import bcrypt from 'bcryptjs'; import jwt from 'jsonwebtoken';
import { z } from 'zod'; import { User, Session } from '../models/index.js'; import { asyncRoute, fail, ok } from '../lib/http.js'; import { authenticate, clearSession, issueSession } from '../middlewares/auth.js'; import { env } from '../config/env.js';
const router = Router(); const credentials = z.object({ email: z.string().email(), password: z.string().min(8).max(128) });
const publicUser = (user) => ({ id: user.id, name: user.name, email: user.email, role: user.role, phone: user.phone });
router.post('/register', asyncRoute(async (req, res) => { const { email, password } = credentials.extend({ name: z.string().min(2).max(80) }).parse(req.body); if (await User.exists({ email: email.toLowerCase() })) throw fail(409, 'EMAIL_EXISTS', 'An account already uses this email'); const user = await User.create({ name: req.body.name, email, passwordHash: await bcrypt.hash(password, 12), role: 'CUSTOMER' }); const session = issueSession(res, user); await Session.create({ user: user.id, tokenId: session.jti, expiresAt: session.expiresAt }); ok(res, { user: publicUser(user) }, 201); }));
function storefrontDestination(returnTo) {
  if (typeof returnTo !== 'string') return '/';
  const [path] = returnTo.split(/[?#]/, 1);
  return /^\/(?:account|addresses|cart|checkout|orders|track-order|quality|shop|(?:shop|product|confirmation)\/[\w-]+)?$/.test(path) ? returnTo : '/';
}

function login({ adminOnly = false } = {}) {
  return asyncRoute(async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
    if (!user || !(await bcrypt.compare(password, user.passwordHash)) || !user.active) {
      throw fail(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
    }
    if (adminOnly && user.role !== 'ADMIN') {
      throw fail(403, 'FORBIDDEN', 'This account does not have administrator access.');
    }
    const redirectTo = user.role === 'ADMIN' ? '/admin' : storefrontDestination(req.body.returnTo);
    const session = issueSession(res, user);
    await Session.create({ user: user.id, tokenId: session.jti, expiresAt: session.expiresAt });
    ok(res, { user: publicUser(user), redirectTo });
  });
}
router.post('/login', login());
router.post('/admin/login', login({ adminOnly: true }));
router.post('/refresh', asyncRoute(async (req, res) => {
  const token = req.cookies.refresh_token;
  if (!token) throw fail(401, 'AUTH_REQUIRED', 'Refresh session is required');
  let decoded;
  try {
    decoded = jwt.verify(token, env.refreshSecret);
  } catch {
    throw fail(401, 'INVALID_SESSION', 'Your session has expired');
  }
  const user = await User.findById(decoded.sub);
  if (!user?.active) throw fail(401, 'AUTH_REQUIRED', 'Account is unavailable');
  const previous = await Session.findOneAndUpdate(
    { tokenId: decoded.jti, user: user.id, revokedAt: null },
    { revokedAt: new Date() },
  );
  if (!previous) throw fail(401, 'SESSION_REVOKED', 'Your session has ended');
  const session = issueSession(res, user);
  await Session.create({ user: user.id, tokenId: session.jti, expiresAt: session.expiresAt });
  ok(res, { user: publicUser(user) });
}));
router.post('/logout', authenticate, asyncRoute(async (req, res) => { await Session.updateOne({ tokenId: req.sessionId }, { revokedAt: new Date() }); clearSession(res); ok(res, { loggedOut: true }); }));
router.get('/me', authenticate, (req, res) => ok(res, { user: publicUser(req.user) }));
export default router;
