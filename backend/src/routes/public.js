import { Router } from 'express'; import { z } from 'zod';
import { Category, Product, LabReport, Certificate, Testimonial, Setting, Order } from '../models/index.js'; import { asyncRoute, fail, ok, parsePagination } from '../lib/http.js';
const router = Router(); const published = { status: 'PUBLISHED' };
const settings = async () => Object.fromEntries((await Setting.find({ key: { $in: ['showLabReports', 'showCertificates', 'googleBusinessUrl', 'googleReadReviewsUrl', 'googleWriteReviewUrl', 'shippingFlatRate', 'freeShippingThreshold', 'processVideoUrl', 'supportEmail', 'supportPhone', 'supportWhatsApp', 'siteContent'] } })).map(x => [x.key, x.value]));
router.get('/home', asyncRoute(async (_req, res) => { const config = await settings(); const [categories, featured, reports, certificates, testimonials] = await Promise.all([Category.find(published).sort('sortOrder name').lean(), Product.find({ ...published, featured: true }).limit(8).populate('category', 'name slug').lean(), config.showLabReports ? LabReport.find(published).sort('displayOrder').lean() : [], config.showCertificates ? Certificate.find({ ...published, $or: [{ expiryDate: null }, { expiryDate: { $gte: new Date() } }] }).sort('displayOrder').lean() : [], Testimonial.find(published).sort('displayOrder').lean()]); ok(res, { homeContent: { processVideoUrl: config.processVideoUrl || null, supportEmail: config.supportEmail || null, supportPhone: config.supportPhone || null, supportWhatsApp: config.supportWhatsApp || null, siteContent: config.siteContent || {} }, categories, featured, labReports: reports, certificates, testimonials, reviewLinks: { business: config.googleBusinessUrl || null, read: config.googleReadReviewsUrl || null, write: config.googleWriteReviewUrl || null }, qualityVisibility: { labReports: Boolean(config.showLabReports && reports.length), certificates: Boolean(config.showCertificates && certificates.length) } }); }));
router.get('/categories', asyncRoute(async (_req, res) => ok(res, { items: await Category.find(published).sort('sortOrder name').lean() })));
router.get('/products', asyncRoute(async (req, res) => {
  const { page, limit } = parsePagination(req.query);
  const filter = { ...published };
  if (req.query.category) filter.category = req.query.category;
  if (req.query.q) filter.$text = { $search: req.query.q };
  if (req.query.featured === 'true') filter.featured = true;
  if (req.query.ids !== undefined) {
    const ids = z.string().parse(req.query.ids).split(',');
    filter._id = { $in: z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(6).parse(ids) };
  }
  const [items, total] = await Promise.all([
    Product.find(filter).populate('category', 'name slug').sort(req.query.sort === 'price-asc' ? { 'variants.sellingPrice': 1 } : { createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);
  ok(res, { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));
router.get('/products/:slug', asyncRoute(async (req, res) => { const item = await Product.findOne({ slug: req.params.slug, ...published }).populate('category', 'name slug').lean(); if (!item) throw fail(404, 'NOT_FOUND', 'Product not found'); ok(res, { item }); }));
router.get('/quality/:type', asyncRoute(async (req, res) => { const map = { reports: ['showLabReports', LabReport], certificates: ['showCertificates', Certificate] }; const entry = map[req.params.type]; if (!entry) throw fail(404, 'NOT_FOUND', 'Document section not found'); const value = await Setting.findOne({ key: entry[0] }); const filter = { ...published }; if (req.params.type === 'certificates') filter.$or = [{ expiryDate: null }, { expiryDate: { $gte: new Date() } }]; if (!value?.value || !await entry[1].exists(filter)) throw fail(404, 'NOT_AVAILABLE', 'This document section is currently unavailable'); ok(res, { items: await entry[1].find(filter).sort('displayOrder').lean() }); }));
router.post('/orders/track', asyncRoute(async (req, res) => { const { orderNumber, email } = z.object({ orderNumber: z.string().trim().min(4).max(40), email: z.string().trim().email().max(254) }).parse(req.body); const order = await Order.findOne({ orderNumber: orderNumber.toUpperCase(), guestEmail: new RegExp(`^${email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }).select('orderNumber status createdAt timeline shipment').lean(); if (!order) throw fail(404, 'ORDER_NOT_FOUND', 'We could not find an order with those details'); ok(res, { order }); }));
router.post('/validate-coupon', asyncRoute(async (req, res) => { const { code, subtotal } = z.object({ code: z.string().min(2), subtotal: z.number().int().min(0) }).parse(req.body); const { Coupon } = await import('../models/index.js'); const coupon = await Coupon.findOne({ code: code.toUpperCase(), active: true }); const now = new Date(); if (!coupon || coupon.minimumSpend > subtotal || coupon.startsAt > now || coupon.endsAt < now || (coupon.maxUses && coupon.uses >= coupon.maxUses)) throw fail(422, 'COUPON_INVALID', 'This coupon is not currently eligible'); const discount = coupon.type === 'PERCENTAGE' ? Math.floor(subtotal * coupon.value / 100) : Math.min(subtotal, coupon.value); ok(res, { code: coupon.code, discount }); }));
export default router;
