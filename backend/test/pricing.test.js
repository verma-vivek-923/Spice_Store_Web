import { afterEach, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../src/index.js';
import * as database from '../src/config/db.js';
import { Cart, Coupon, Order, Product, Setting } from '../src/models/index.js';
import { priceOrder } from '../src/lib/pricing.js';

afterEach(() => vi.restoreAllMocks());

function rates(settings = {}) {
  const session = vi.fn().mockResolvedValue(Object.entries(settings).map(([key, value]) => ({ key, value })));
  vi.spyOn(Setting, 'find').mockReturnValue({ session });
  return session;
}

it('includes the threshold in free delivery and charges the standard fee below it', async () => {
  rates();
  expect(await priceOrder(99900)).toMatchObject({ shipping: 0, total: 99900 });
  expect(await priceOrder(99899)).toMatchObject({ shipping: 4900, total: 104799 });
});

it('applies the discount before checking the configured delivery threshold without redeeming the code', async () => {
  const settings = rates({ freeShippingThreshold: 100000, shippingFlatRate: 2500 });
  const coupon = { type: 'PERCENTAGE', value: 10, uses: 1, maxUses: 2 };
  const lookup = vi.fn().mockResolvedValue(coupon);
  vi.spyOn(Coupon, 'findOne').mockReturnValue({ session: lookup });
  const session = {};
  const quote = await priceOrder(100001, 'save10', session);
  expect(quote).toMatchObject({ discount: 10000, shipping: 2500, total: 92501 });
  expect(coupon.uses).toBe(1);
  expect(Coupon.findOne).toHaveBeenCalledWith({ code: 'SAVE10', active: true });
  expect(lookup).toHaveBeenCalledWith(session);
  expect(settings).toHaveBeenCalledWith(session);
});

it('caps a fixed discount at the subtotal', async () => {
  rates();
  vi.spyOn(Coupon, 'findOne').mockReturnValue({ session: async () => ({ type: 'FIXED', value: 50000 }) });
  expect(await priceOrder(20000, 'SAVE')).toMatchObject({ discount: 20000, shipping: 4900, total: 4900 });
});

it.each([null, { minimumSpend: 501 }, { endsAt: new Date(0) }, { maxUses: 1, uses: 1 }])(
  'rejects ineligible coupons (%j)', async coupon => {
    vi.spyOn(Coupon, 'findOne').mockReturnValue({ session: async () => coupon });
    await expect(priceOrder(500, 'EXPIRED')).rejects.toMatchObject({ code: 'COUPON_INVALID' });
  }
);

it('quotes delivery on the cart and coupon routes and rejects a changed total before redeeming', async () => {
  rates({ freeShippingThreshold: 100000, shippingFlatRate: 2500 });
  const variant = { _id: 'v1', sellingPrice: 50000, available: 5, reserved: 0, active: true };
  const product = {
    _id: 'p1', status: 'PUBLISHED', images: [], save: vi.fn(),
    variants: { id: () => ({ ...variant, toObject: () => variant }) },
  };
  vi.spyOn(Cart, 'findOne').mockReturnValue({
    populate: async () => ({ items: [{ product, variantId: 'v1', quantity: 2 }] }),
  });
  const coupon = { code: 'SAVE', type: 'FIXED', value: 5000, uses: 0, save: vi.fn() };
  vi.spyOn(Coupon, 'findOne').mockReturnValue({ session: async () => coupon });
  const cart = await request(app).get('/api/v1/cart').expect(200);
  expect(cart.body.data).toMatchObject({ subtotal: 100000, shipping: 0 });
  const quote = await request(app).post('/api/v1/validate-coupon').send({ code: 'save', subtotal: 100000 }).expect(200);
  expect(quote.body.data).toEqual({ code: 'SAVE', discount: 5000, shipping: 2500 });

  vi.spyOn(database, 'requireTransactionDatabase').mockImplementation(() => {});
  vi.spyOn(mongoose, 'startSession').mockResolvedValue({ withTransaction: fn => fn(), endSession: vi.fn() });
  vi.spyOn(Product, 'findById').mockReturnValue({ session: async () => product });
  const create = vi.spyOn(Order, 'create').mockResolvedValue([]);
  const clear = vi.spyOn(Cart, 'deleteOne').mockResolvedValue({});
  const response = await request(app).post('/api/v1/orders/checkout').send({
    email: 'guest@example.test', paymentMethod: 'COD', couponCode: 'SAVE', expectedTotal: 95000,
    address: { recipient: 'Test User', phone: '9000000000', line1: 'Test Road', city: 'Pune', state: 'Maharashtra', postalCode: '411001' },
  }).expect(409);
  expect(response.body.error.code).toBe('TOTAL_CHANGED');
  expect(coupon.save).not.toHaveBeenCalled();
  expect(create).not.toHaveBeenCalled();
  expect(clear).not.toHaveBeenCalled();
});
