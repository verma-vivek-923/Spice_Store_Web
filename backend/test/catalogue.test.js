import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import request from 'supertest';
import { app } from '../src/index.js';
import { issueSession } from '../src/middlewares/auth.js';
import { AuditLog, Cart, Certificate, LabReport, Order, Product, Session, Setting, User } from '../src/models/index.js';

const ids = Array.from({ length: 10 }, (_, i) => String(i + 1).padStart(24, '0'));
const endpoint = id => `/api/v1/admin/products/${id}/position`;
let settings;

function agent(role = 'ADMIN') {
  const user = { id: '1', role, active: true };
  const client = request.agent(app);
  issueSession({ cookie(name, value) {
    if (name === 'access_token') client.set('Cookie', `${name}=${value}`);
  } }, user);
  vi.spyOn(Session, 'findOne').mockResolvedValue({});
  vi.spyOn(User, 'findById').mockResolvedValue(user);
  return client;
}

beforeEach(() => {
  settings = [];
  vi.spyOn(Setting, 'find').mockReturnValue({ select: () => ({ lean: () => settings }) });
  vi.spyOn(Setting, 'updateOne').mockResolvedValue({ matchedCount: 1 });
  vi.spyOn(Product, 'find').mockReturnValue({
    select: () => ({ sort: () => ({ lean: () => ids.map(_id => ({ _id })) }) }),
  });
  vi.spyOn(AuditLog, 'create').mockResolvedValue({});
});
afterEach(() => vi.restoreAllMocks());

const deleteUrl = `/api/v1/admin/products/${ids[0]}`;

it('only permits an admin to delete a valid product ID', async () => {
  vi.spyOn(Product, 'findByIdAndDelete');
  await request(app).delete(deleteUrl).expect(401);
  await agent('CUSTOMER').delete(deleteUrl).expect(403);
  await agent().delete('/api/v1/admin/products/bad-id').expect(422);
  expect(Product.findByIdAndDelete).not.toHaveBeenCalled();
});

it('protects stock needed for dispatch and rejects missing products', async () => {
  const session = vi.fn().mockResolvedValueOnce({ _id: 'order' }).mockResolvedValue(null);
  vi.spyOn(Order, 'exists').mockReturnValue({ session });
  vi.spyOn(Product, 'findByIdAndDelete').mockResolvedValue(null);
  const client = agent();
  const blocked = await client.delete(deleteUrl).expect(409);
  expect(blocked.body.error.code).toBe('PRODUCT_IN_USE');
  expect(Product.findByIdAndDelete).not.toHaveBeenCalled();
  await client.delete(deleteUrl).expect(404);
  expect(Setting.updateOne).not.toHaveBeenCalled();
  expect(AuditLog.create).not.toHaveBeenCalled();
});

it('removes a product from carts and display order without deleting order history or quality records', async () => {
  const id = ids[0];
  vi.spyOn(Order, 'exists').mockReturnValue({ session: async () => null });
  vi.spyOn(Product, 'findByIdAndDelete').mockResolvedValue({ name: 'Chilli' });
  for (const model of [Cart, Certificate, LabReport]) vi.spyOn(model, 'updateMany').mockResolvedValue({});
  const res = await agent().delete(deleteUrl).expect(200);
  expect(res.body.data.deleted).toBe(true);
  expect(Product.findByIdAndDelete).toHaveBeenCalledWith(id, expect.any(Object));
  expect(Cart.updateMany).toHaveBeenCalledWith({ 'items.product': id }, { $pull: { items: { product: id } } }, expect.any(Object));
  expect(Setting.updateOne.mock.calls.map(call => call[1].$pull)).toEqual([{ 'value.ids': id }, { 'value.catalogue.productIds': id }]);
  for (const model of [Certificate, LabReport]) {
    expect(model.updateMany).toHaveBeenCalledWith({ linkedProduct: id }, { $unset: { linkedProduct: 1 } }, expect.any(Object));
  }
  expect(AuditLog.create).toHaveBeenCalledWith([expect.objectContaining({ action: 'DELETE', entityId: id })], expect.any(Object));
});

it('requires an admin and a single step', async () => {
  const url = endpoint(ids[0]);
  await request(app).patch(url).expect(401);
  await agent('CUSTOMER').patch(url).expect(403);
  await agent().patch(url).send({ delta: 2, neighbor: ids[2] }).expect(422);
  expect(Setting.updateOne).not.toHaveBeenCalled();
});

it('moves the ninth product onto Home, retaining the rest of the catalogue', async () => {
  const res = await agent().patch(endpoint(ids[8])).send({ delta: -1, neighbor: ids[7] }).expect(200);
  expect(res.body.data.position).toBe(8);
  expect(Product.find).toHaveBeenCalledWith({ status: 'PUBLISHED' });
  expect(Setting.updateOne.mock.calls[0][1].$set.value.ids).toEqual([...ids.slice(0, 7), ids[8], ids[7], ids[9]]);
  expect(AuditLog.create).toHaveBeenCalledWith(expect.objectContaining({ action: 'PRODUCT_MOVE', entityId: ids[8] }));
});

it('uses existing homepage choices as the starting sequence, skipping unpublished items', async () => {
  const pins = [ids[7], 'f'.repeat(24), ids[2]];
  settings.push({ key: 'siteContent', value: { catalogue: { productIds: pins } } });
  await agent().patch(endpoint(ids[7])).send({ delta: 1, neighbor: ids[2] }).expect(200);
  expect(Setting.updateOne.mock.calls[0][1].$set.value.ids.slice(0, 4)).toEqual([ids[2], ids[7], ids[0], ids[1]]);
  expect(Setting.updateOne.mock.calls[1][1]).toEqual({ $unset: { 'value.catalogue.productIds': 1 } });
});

it('rejects stale, out-of-bounds, and unpublished moves', async () => {
  const client = agent();
  for (const [id, delta, neighbor] of [[ids[0], -1, ids[1]], [ids[0], 1, ids[3]], ['f'.repeat(24), 1, ids[0]]]) {
    await client.patch(endpoint(id)).send({ delta, neighbor }).expect(409);
  }
  expect(Setting.updateOne).not.toHaveBeenCalled();
});

it('uses the same saved positions before pagination and groups unpublished products last in admin', async () => {
  settings.push({ key: 'catalogueOrder', value: { ids } });
  vi.spyOn(Product, 'aggregate').mockResolvedValue([]);
  vi.spyOn(Product, 'populate').mockResolvedValue([]);
  vi.spyOn(Product, 'countDocuments').mockResolvedValue(10);
  await agent().get('/api/v1/admin/products?limit=8&page=2').expect(200);
  await request(app).get('/api/v1/products?limit=8').expect(200);
  const [[admin], [shop]] = Product.aggregate.mock.calls;
  expect(admin[1].$addFields.position).toEqual(shop[1].$addFields.position);
  expect(admin[2].$sort).toEqual({ live: -1, position: 1, createdAt: -1, _id: -1 });
  expect(admin[3]).toEqual({ $skip: 8 });
  expect(shop[0]).toEqual({ $match: { status: 'PUBLISHED' } });
  expect(shop[4]).toEqual({ $limit: 8 });
});
