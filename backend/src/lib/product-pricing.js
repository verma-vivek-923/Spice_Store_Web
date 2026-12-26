import { z } from 'zod';

const minor = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const variantInput = z.object({
  weightGrams: z.number().int().positive().max(1000000),
  mrp: minor.optional(), sellingPrice: minor.optional(), priceOverride: z.boolean().default(false),
}).passthrough();

export const pricingInput = z.object({
  pricingMode: z.enum(['AUTO', 'MANUAL', 'HYBRID']),
  basePricing: z.object({ mrpPerKgMinor: minor, sellingPricePerKgMinor: minor }).optional(),
  variants: z.array(variantInput),
});

export function calculateVariantPrices(input) {
  const { pricingMode, basePricing, variants } = pricingInput.parse(input);
  if (pricingMode !== 'MANUAL' && !basePricing) throw new Error('Enter both per kilogram prices.');
  const weights = new Set();
  return variants.map(variant => {
    if (weights.has(variant.weightGrams)) throw new Error('Packet weights must be unique.');
    weights.add(variant.weightGrams);
    const automatic = pricingMode === 'AUTO' || (pricingMode === 'HYBRID' && !variant.priceOverride);
    const mrp = automatic ? Math.round(basePricing.mrpPerKgMinor * variant.weightGrams / 1000) : variant.mrp;
    const sellingPrice = automatic ? Math.round(basePricing.sellingPricePerKgMinor * variant.weightGrams / 1000) : variant.sellingPrice;
    if (!Number.isSafeInteger(mrp) || !Number.isSafeInteger(sellingPrice) || mrp < 0 || sellingPrice < 0) throw new Error('Enter valid packet prices.');
    if (sellingPrice > mrp) throw new Error('Selling price cannot exceed packet MRP.');
    return { ...variant, mrp, sellingPrice };
  });
}
