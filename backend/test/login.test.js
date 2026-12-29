import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { app } from '../src/index.js';
import { Session, Setting, User } from '../src/models/index.js';

const password = 'test-password';
const passwordHash = bcrypt.hashSync(password, 4);
const admin = { email: 'admin@example.test', password };
const customer = { email: 'customer@example.test', password };
const login = '/api/v1/auth/login';
const adminLogin = '/api/v1/auth/admin/login';
const me = '/api/v1/auth/me';
const settings = '/api/v1/admin/settings';

beforeEach(() => {
  const users = [
    { id: '1', email: admin.email, role: 'ADMIN', active: true, passwordHash },
    { id: '2', email: customer.email, role: 'CUSTOMER', active: true, passwordHash },
    { id: '3', email: 'inactive@example.test', role: 'ADMIN', active: false, passwordHash },
  ];
  const sessions = new Map();
  vi.spyOn(User, 'findOne').mockImplementation(({ email }) => ({ select: () => users.find(user => user.email === email) }));
  vi.spyOn(User, 'findById').mockImplementation(id => users.find(user => user.id === id));
  vi.spyOn(Session, 'create').mockImplementation(session => sessions.set(session.tokenId, session));
  vi.spyOn(Session, 'findOne').mockImplementation(({ tokenId, user, revokedAt }) => {
    const session = sessions.get(tokenId);
    return session?.user === user && revokedAt === null && !session.revokedAt ? session : null;
  });
  vi.spyOn(Session, 'updateOne').mockImplementation(({ tokenId }, update) => Object.assign(sessions.get(tokenId), update));
  vi.spyOn(Session, 'findOneAndUpdate').mockImplementation(async (filter, update) => {
    const session = await Session.findOne(filter);
    return session && Object.assign(session, update);
  });
  vi.spyOn(Setting, 'find').mockResolvedValue([]);
});

afterEach(() => vi.restoreAllMocks());

it.each([login, adminLogin])('authenticates admins at %s and rechecks their current role', async path => {
  const agent = request.agent(app);
  const response = await agent.post(path).send({ ...admin, returnTo: '/checkout' }).expect(200);
  expect(response.body.data).toMatchObject({ user: { role: 'ADMIN' }, redirectTo: '/admin' });
  expect(response.body.data.user).not.toHaveProperty('passwordHash');
  await agent.get(settings).expect(200);
  const user = await User.findById('1');
  user.role = 'CUSTOMER';
  await agent.get(settings).expect(403);
});

it('uses the stored customer role and retains the intended storefront page', async () => {
  const agent = request.agent(app);
  const returnTo = '/shop?q=pepper#results';
  const response = await agent.post(login).send({ ...customer, returnTo, role: 'ADMIN' }).expect(200);
  expect(response.body.data).toMatchObject({ user: { role: 'CUSTOMER' }, redirectTo: returnTo });
  await agent.get('/api/v1/admin/dashboard').expect(403);
  await request(app).get('/api/v1/admin/dashboard').expect(401);
});

it.each([undefined, '//example.test', 'https://example.test', '/admin', '/shop/../admin', '/login'])('falls back to the storefront for %s', async returnTo => {
  const response = await request(app).post(login).send({ ...customer, returnTo }).expect(200);
  expect(response.body.data.redirectTo).toBe('/');
});

it('rejects customers on the dedicated admin form without issuing cookies', async () => {
  const response = await request(app).post(adminLogin).send({ ...customer, role: 'ADMIN' }).expect(403);
  expect(response.headers['set-cookie']).toBeUndefined();
  expect(Session.create).not.toHaveBeenCalled();
});

it.each([login, adminLogin])('rejects invalid or inactive credentials at %s', async path => {
  for (const body of [{ ...admin, password: 'incorrect' }, { email: 'missing@example.test', password }, { email: 'inactive@example.test', password }]) {
    const response = await request(app).post(path).send(body).expect(401);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(response.headers['set-cookie']).toBeUndefined();
  }
  expect(Session.create).not.toHaveBeenCalled();
});

it('rotates a valid session and rejects reuse of the old refresh cookie', async () => {
  const agent = request.agent(app);
  const response = await agent.post(login).send(admin).expect(200);
  const cookies = response.headers['set-cookie'].map(cookie => cookie.split(';')[0]).join('; ');
  await agent.post('/api/v1/auth/refresh').expect(200);
  await agent.get(settings).expect(200);
  await request(app).post('/api/v1/auth/refresh').set('Cookie', cookies).expect(401);
});

it.each([admin, customer])('restores $email across requests and revokes both cookies on logout', async credentials => {
  const agent = request.agent(app);
  const response = await agent.post(login).send(credentials).expect(200);
  const cookies = response.headers['set-cookie'].map(cookie => cookie.split(';')[0]).join('; ');
  const restored = await agent.get(me).expect(200);
  expect(restored.body.data.user).toEqual(response.body.data.user);
  await agent.post('/api/v1/auth/logout').expect(200);
  await agent.get(me).expect(401);
  await request(app).get(me).set('Cookie', cookies).expect(401);
  await request(app).post('/api/v1/auth/refresh').set('Cookie', cookies).expect(401);
});
