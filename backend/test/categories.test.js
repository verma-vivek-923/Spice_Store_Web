import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import request from 'supertest';
import { app } from '../src/index.js';
import { issueSession } from '../src/middlewares/auth.js';
import { AuditLog, Category, Product, Session, User } from '../src/models/index.js';

const path = '/api/v1/admin/categories';
const id = '678987654321012345678901';
const endpoint = `${path}/${id}`;

function asUser(role = 'ADMIN') {
  const user = { id: '1', role, active: true };
  const agent = request.agent(app);
  issueSession({ cookie(name, value) {
    if (name === 'access_token') agent.set('Cookie', `${name}=${value}`);
  } }, user);
  vi.spyOn(Session, 'findOne').mockResolvedValue({});
  vi.spyOn(User, 'findById').mockResolvedValue(user);
  return agent;
}

beforeEach(() => {
  vi.spyOn(Product, 'exists').mockResolvedValue(null);
  vi.spyOn(Category, 'findByIdAndDelete').mockResolvedValue(null);
  vi.spyOn(AuditLog, 'create').mockResolvedValue({});
});
afterEach(() => vi.restoreAllMocks());

it('returns counts for both linked and empty categories', async () => {
  vi.spyOn(Category, 'find').mockReturnValue({
    sort: () => ({ lean: () => [{ _id: id }, { _id: 'other' }] }),
  });
  vi.spyOn(Product, 'aggregate').mockResolvedValue([{ _id: id, count: 3 }]);
  const res = await asUser().get(path).expect(200);
  expect(res.body.data.items.map(item => item.productCount)).toEqual([3, 0]);
});

it('limits deletion to administrators', async () => {
  await request(app).delete(endpoint).expect(401);
  await asUser('CUSTOMER').delete(endpoint).expect(403);
  expect(Product.exists).not.toHaveBeenCalled();
  expect(Category.findByIdAndDelete).not.toHaveBeenCalled();
});

it('rejects invalid and missing categories without logging a deletion', async () => {
  const agent = asUser();
  await agent.delete(`${path}/bad-id`).expect(422);
  expect(Category.findByIdAndDelete).not.toHaveBeenCalled();
  await agent.delete(endpoint).expect(404);
  expect(AuditLog.create).not.toHaveBeenCalled();
});

it('blocks deletion if any product references the category, regardless of status', async () => {
  Product.exists.mockResolvedValue({ _id: 'linked' });
  const res = await asUser().delete(endpoint).expect(409);
  expect(res.body.error.code).toBe('CATEGORY_IN_USE');
  expect(Product.exists).toHaveBeenCalledWith({ category: id });
  expect(Category.findByIdAndDelete).not.toHaveBeenCalled();
  expect(AuditLog.create).not.toHaveBeenCalled();
});

it('deletes only the requested unused category and records the action', async () => {
  Category.findByIdAndDelete.mockResolvedValue({ id, name: 'Whole spices' });
  const res = await asUser().delete(endpoint).expect(200);
  expect(res.body.data.deleted).toBe(true);
  expect(Category.findByIdAndDelete).toHaveBeenCalledWith(id);
  expect(AuditLog.create).toHaveBeenCalledWith(expect.objectContaining({
    action: 'DELETE', entity: 'Category', entityId: id, actor: '1',
  }));
});
