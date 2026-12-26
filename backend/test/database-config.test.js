import { expect, it } from 'vitest';
import request from 'supertest';
import { assertTransactionTopology } from '../src/config/db.js';
import { app } from '../src/index.js';
import { Cart } from '../src/models/index.js';

it('rejects standalone MongoDB while allowing transaction-capable deployments', () => {
  expect(() => assertTransactionTopology({ isWritablePrimary: true })).toThrow(/replica set or connect through mongos/i);
  expect(() => assertTransactionTopology({ setName: 'rs0' })).not.toThrow();
  expect(() => assertTransactionTopology({ msg: 'isdbgrid' })).not.toThrow();
});

it('defines one unique partial owner index for carts', () => {
  const ownerIndexes = Cart.schema.indexes().filter(([fields]) => fields.owner === 1);
  expect(ownerIndexes).toHaveLength(1);
  expect(ownerIndexes[0][1]).toMatchObject({
    unique: true,
    partialFilterExpression: { owner: { $exists: true } },
  });
});

it('blocks checkout before touching the database when transactions are unavailable', async () => {
  const response = await request(app).post('/api/v1/orders/checkout').send({});
  expect(response.status).toBe(409);
  expect(response.body.error).toMatchObject({ code: 'TRANSACTIONS_REQUIRED' });
});
