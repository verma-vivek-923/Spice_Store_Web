import { Coupon, Setting } from '../models/index.js';
import { fail } from './http.js';

// All amounts are in paise. Previewing a code never consumes a use.
export async function priceOrder(subtotal, code, session = null) {
  let coupon;
  let discount = 0;
  if (code) {
    coupon = await Coupon.findOne({ code: code.toUpperCase(), active: true }).session(session);
    const now = new Date();
    if (!coupon || coupon.minimumSpend > subtotal || (coupon.startsAt && coupon.startsAt > now)
      || (coupon.endsAt && coupon.endsAt < now) || (coupon.maxUses && coupon.uses >= coupon.maxUses)) {
      throw fail(422, 'COUPON_INVALID', 'This coupon is not currently eligible.');
    }
    discount = coupon.type === 'PERCENTAGE'
      ? Math.floor(subtotal * coupon.value / 100)
      : Math.min(subtotal, coupon.value);
  }

  const settings = await Setting.find({ key: { $in: ['shippingFlatRate', 'freeShippingThreshold'] } }).session(session);
  const config = Object.fromEntries(settings.map(({ key, value }) => [key, value]));
  const shipping = subtotal - discount >= Number(config.freeShippingThreshold || 99900)
    ? 0 : Number(config.shippingFlatRate || 4900);
  return { coupon, discount, shipping, total: subtotal - discount + shipping };
}
