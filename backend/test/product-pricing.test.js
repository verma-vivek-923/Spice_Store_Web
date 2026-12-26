import { describe, expect, it } from 'vitest';
import { calculateVariantPrices } from '../src/lib/product-pricing.js';

describe('packet pricing', () => {
  it('calculates integer paise from kilogram rates', () => {
    const variants = [100, 250, 500, 1000].map(weightGrams => ({ weightGrams }));
    const result = calculateVariantPrices({ pricingMode: 'AUTO', basePricing: { mrpPerKgMinor: 150000, sellingPricePerKgMinor: 100000 }, variants });
    expect(result.map(({ mrp, sellingPrice }) => [mrp, sellingPrice])).toEqual([[15000, 10000], [37500, 25000], [75000, 50000], [150000, 100000]]);
  });
  it('preserves hybrid overrides and rejects duplicate weights', () => {
    const input = { pricingMode: 'HYBRID', basePricing: { mrpPerKgMinor: 150000, sellingPricePerKgMinor: 120000 }, variants: [{ weightGrams: 100, priceOverride: true, mrp: 17000, sellingPrice: 9000 }] };
    expect(calculateVariantPrices(input)[0]).toMatchObject({ mrp: 17000, sellingPrice: 9000 });
    expect(() => calculateVariantPrices({ ...input, variants: [input.variants[0], input.variants[0]] })).toThrow(/unique/);
  });
  it('uses explicit manual prices and rounds automatic prices in paise', () => {
    expect(calculateVariantPrices({ pricingMode: 'MANUAL', variants: [{ weightGrams: 50, mrp: 123, sellingPrice: 100 }] })[0]).toMatchObject({ mrp: 123, sellingPrice: 100 });
    expect(calculateVariantPrices({ pricingMode: 'AUTO', basePricing: { mrpPerKgMinor: 101, sellingPricePerKgMinor: 99 }, variants: [{ weightGrams: 50 }] })[0]).toMatchObject({ mrp: 5, sellingPrice: 5 });
    expect(() => calculateVariantPrices({ pricingMode: 'MANUAL', variants: [{ weightGrams: 50, mrp: 100, sellingPrice: 101 }] })).toThrow(/MRP/);
  });
});
