import { afterEach, expect, it, vi } from 'vitest';
import request from 'supertest';
import { app } from '../src/index.js';
import { Product } from '../src/models/index.js';

afterEach(() => vi.restoreAllMocks());

it('looks up homepage products across the catalogue without exposing unpublished products', async () => {
  const ids = Array.from({ length: 8 }, (_, i) => String(i + 1).repeat(24));
  const query = {
    populate: vi.fn().mockReturnThis(),
    sort: vi.fn().mockReturnThis(),
    skip: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    lean: vi.fn().mockResolvedValue([{ _id: ids[1] }]),
  };
  vi.spyOn(Product, 'find').mockReturnValue(query);
  vi.spyOn(Product, 'countDocuments').mockResolvedValue(1);
  const response = await request(app).get('/api/v1/products').query({ ids: ids.join(',') }).expect(200);
  const filter = { status: 'PUBLISHED', _id: { $in: ids } };
  expect(Product.find).toHaveBeenCalledWith(filter);
  expect(Product.countDocuments).toHaveBeenCalledWith(filter);
  expect(response.body.data.items).toEqual([{ _id: ids[1] }]);
});

it('rejects invalid or oversized homepage product lists before querying', async () => {
  vi.spyOn(Product, 'find');
  for (const ids of ['bad-id', '', Array(9).fill('1'.repeat(24)).join(',')]) {
    await request(app).get('/api/v1/products').query({ ids }).expect(422);
  }
  expect(Product.find).not.toHaveBeenCalled();
});
