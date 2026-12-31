import express, { Router } from 'express'; import mongoose from 'mongoose'; import { z } from 'zod'; import { createHash, randomUUID } from 'node:crypto'; import { mkdir, writeFile } from 'node:fs/promises'; import { fileURLToPath } from 'node:url'; import path from 'node:path';
import { AuditLog, Category, Certificate, Coupon, InventoryTransaction, LabReport, Order, Product, Setting, Testimonial, User } from '../models/index.js'; import { asyncRoute, fail, ok, parsePagination, slugify } from '../lib/http.js'; import { authenticate, requireRole } from '../middlewares/auth.js';
import { catalogueWrite, requireTransactionDatabase } from '../config/db.js';
import { Cart } from '../models/index.js';
import { calculateVariantPrices } from '../lib/product-pricing.js';
import { cataloguePage, moveProduct } from '../lib/catalogue.js';
const router = Router(); router.use(authenticate, requireRole('ADMIN'));
const uploadDir = fileURLToPath(new URL('../../uploads/', import.meta.url));
router.post('/site-videos', express.raw({ type: ['video/mp4', 'video/webm'], limit: '50mb' }), asyncRoute(async (req, res) => {
  const bytes = req.body;
  const mp4 = Buffer.isBuffer(bytes) && bytes.length > 12 && bytes.toString('ascii', 4, 8) === 'ftyp' && req.is('video/mp4');
  const webm = Buffer.isBuffer(bytes) && bytes.length > 4 && bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) && req.is('video/webm');
  if (!mp4 && !webm) throw fail(422, 'INVALID_VIDEO', 'Choose an MP4 or WebM video under 50 MB.');
  const ext = mp4 ? 'mp4' : 'webm';
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  if (cloud && key && secret) {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = createHash('sha1').update(`timestamp=${timestamp}${secret}`).digest('hex');
    const form = new FormData(); form.append('file', new Blob([bytes], { type: req.headers['content-type'] }), `process.${ext}`); form.append('api_key', key); form.append('timestamp', timestamp); form.append('signature', signature);
    const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/video/upload`, { method: 'POST', body: form });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.secure_url) throw fail(502, 'UPLOAD_FAILED', 'Video storage rejected the upload.');
    return ok(res, { url: result.secure_url }, 201);
  }
  if (process.env.NODE_ENV === 'production') throw fail(503, 'MEDIA_UNCONFIGURED', 'Video upload requires Cloudinary configuration.');
  await mkdir(uploadDir, { recursive: true });
  const filename = `${randomUUID()}.${ext}`;
  await writeFile(path.join(uploadDir, filename), bytes, { flag: 'wx' });
  ok(res, { url: `/api/v1/media/${filename}` }, 201);
}));
router.post('/product-images', express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '5mb' }), asyncRoute(async (req, res) => {
  const bytes = req.body;
  if (!Buffer.isBuffer(bytes)) throw fail(422, 'INVALID_IMAGE', 'Choose a JPEG, PNG or WebP image under 5 MB.');
  const jpeg = bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = bytes.length > 8 && bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const webp = bytes.length > 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  const ext = jpeg && req.is('image/jpeg') ? 'jpg' : png && req.is('image/png') ? 'png' : webp && req.is('image/webp') ? 'webp' : null;
  if (!ext) throw fail(422, 'INVALID_IMAGE', 'File contents do not match an accepted image format.');
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  if (cloud && key && secret) {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = createHash('sha1').update(`timestamp=${timestamp}${secret}`).digest('hex');
    const form = new FormData(); form.append('file', new Blob([bytes], { type: req.headers['content-type'] }), `product.${ext}`); form.append('api_key', key); form.append('timestamp', timestamp); form.append('signature', signature);
    let response; try { response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/upload`, { method: 'POST', body: form }); } catch { throw fail(502, 'UPLOAD_FAILED', 'Could not connect to image storage.'); }
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.secure_url) throw fail(502, 'UPLOAD_FAILED', 'Image storage rejected the upload. Check the media configuration.');
    return ok(res, { url: result.secure_url }, 201);
  }
  if (process.env.NODE_ENV === 'production') throw fail(503, 'MEDIA_UNCONFIGURED', 'Product image upload requires Cloudinary configuration.');
  await mkdir(uploadDir, { recursive: true });
  const filename = `${randomUUID()}.${ext}`;
  await writeFile(path.join(uploadDir, filename), bytes, { flag: 'wx' });
  ok(res, { url: `/api/v1/media/${filename}` }, 201);
}));
const publicPhone = z.string().trim().regex(/^\+[1-9][0-9]{6,14}$/, 'Enter a number with its country code, starting with +').nullable().optional();
const log = (req, action, entity, entityId, details) => AuditLog.create({ actor: req.user.id, action, entity, entityId, details });
const categoryInput = z.object({ name: z.string().min(2), slug: z.string().optional(), description: z.string().max(1000).optional(), image: z.string().url().optional(), status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(), sortOrder: z.number().int().optional() });
const variant = z.object({ sku: z.string().min(2), label: z.string().min(1), weightGrams: z.number().int().positive(), mrp: z.number().int().nonnegative(), sellingPrice: z.number().int().nonnegative(), onHand: z.number().int().nonnegative().default(0), lowStockThreshold: z.number().int().nonnegative().default(5), priceOverride: z.boolean().optional(), active: z.boolean().default(true), image: z.string().url().optional() });
const productInput = z.object({ name: z.string().min(2), slug: z.string().optional(), category: z.string(), shortDescription: z.string().min(4), description: z.string().optional(), images: z.array(z.object({ url: z.string().url(), alt: z.string().min(2) })).default([]), ingredients: z.array(z.string()).default([]), origin: z.string().optional(), storage: z.string().optional(), shelfLife: z.string().optional(), disclosures: z.string().optional(), seo: z.object({ title: z.string().optional(), description: z.string().optional() }).optional(), featured: z.boolean().optional(), bestseller: z.boolean().optional(), newArrival: z.boolean().optional(), status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(), pricingMode: z.enum(['AUTO', 'MANUAL', 'HYBRID']).optional(), basePricing: z.object({ mrpPerKgMinor: z.number().int().nonnegative(), sellingPricePerKgMinor: z.number().int().nonnegative() }).optional(), variants: z.array(variant).min(1) });
const editorInput = z.object({ name: z.string().trim().min(2), category: z.string().refine(mongoose.isValidObjectId, 'Choose a valid category'), shortDescription: z.string().trim().min(4), images: z.array(z.object({ url: z.string().url(), alt: z.string().optional().default('') })).default([]), ingredients: z.array(z.string()).default([]), origin: z.string().optional(), storage: z.string().optional(), shelfLife: z.string().optional(), packaging: z.string().optional(), disclosures: z.string().optional(), featured: z.boolean().default(false), bestseller: z.boolean().default(false), newArrival: z.boolean().default(false), pricingMode: z.enum(['AUTO', 'MANUAL', 'HYBRID']), basePricing: z.object({ mrpPerKgMinor: z.number().int().nonnegative(), sellingPricePerKgMinor: z.number().int().nonnegative() }).optional(), variants: z.array(z.object({ _id: z.string().optional(), weightGrams: z.number().int().positive(), label: z.string().min(1), onHand: z.number().int().nonnegative(), mrp: z.number().int().nonnegative(), sellingPrice: z.number().int().nonnegative(), priceOverride: z.boolean().default(false), active: z.boolean().default(true) })).min(1) });
async function saveEditor(req, res, existing) {
  const input = editorInput.parse(req.body);
  if (!await Category.exists({ _id: input.category, status: 'PUBLISHED' })) throw fail(422, 'CATEGORY_INVALID', 'Choose a published category.');
  let priced; try { priced = calculateVariantPrices(input); } catch (error) { throw fail(422, 'PRICING_INVALID', error.message); }
  const item = existing || new Product({ slug: `${slugify(input.name)}-${new mongoose.Types.ObjectId().toString()}`, status: 'DRAFT' });
  const seen = new Set();
  for (const v of priced) {
    if (v._id && (!mongoose.isValidObjectId(v._id) || seen.has(v._id))) throw fail(422, 'VARIANT_INVALID', 'Invalid or duplicate variant.');
    if (v._id) seen.add(v._id);
    const current = v._id ? item.variants.id(v._id) : null;
    if (v._id && !current) throw fail(422, 'VARIANT_INVALID', 'The variant does not belong to this product.');
    if (current) { current.label = v.label; current.weightGrams = v.weightGrams; current.mrp = v.mrp; current.sellingPrice = v.sellingPrice; current.priceOverride = v.priceOverride; }
    else { const id = new mongoose.Types.ObjectId(); item.variants.push({ _id: id, sku: `P${item._id.toString().toUpperCase()}-${v.weightGrams}G-${id.toString().toUpperCase()}`, label: v.label, weightGrams: v.weightGrams, mrp: v.mrp, sellingPrice: v.sellingPrice, priceOverride: v.priceOverride, onHand: v.onHand, active: true }); }
  }
  const { variants: _variants, ...fields } = input; item.set(fields);
  if (item.status === 'PUBLISHED' && (!item.images.length || !item.variants.some(v => v.active))) throw fail(422, 'PUBLICATION_INVALID', 'Published products need an image and at least one active variant.');
  const activeWeights = item.variants.filter(v => v.active).map(v => v.weightGrams);
  if (new Set(activeWeights).size !== activeWeights.length) throw fail(422, 'VARIANT_INVALID', 'Active packet weights must be unique.');
  await item.save();
  ok(res, { item }, existing ? 200 : 201);
}
router.get('/dashboard', asyncRoute(async (_req, res) => { const [sales, totalOrders, pending, delivered, activeProducts, customers, lowStock, recent] = await Promise.all([Order.aggregate([{ $match: { paymentStatus: { $in: ['PENDING', 'PAID'] }, status: { $ne: 'CANCELLED' } } }, { $group: { _id: null, total: { $sum: '$total' } } }]), Order.countDocuments(), Order.countDocuments({ status: { $in: ['PLACED', 'CONFIRMED', 'PROCESSING', 'PACKED'] } }), Order.countDocuments({ status: 'DELIVERED' }), Product.countDocuments({ status: 'PUBLISHED' }), User.countDocuments({ role: 'CUSTOMER' }), Product.aggregate([{ $unwind: '$variants' }, { $project: { name: 1, sku: '$variants.sku', available: { $subtract: ['$variants.onHand', { $add: ['$variants.reserved', '$variants.allocated'] }] }, threshold: '$variants.lowStockThreshold' } }, { $match: { $expr: { $lte: ['$available', '$threshold'] } } }]), Order.find().sort('-createdAt').limit(8).select('orderNumber customerSnapshot total status createdAt')]); ok(res, { metrics: { totalSales: sales[0]?.total || 0, totalOrders, pendingOrders: pending, deliveredOrders: delivered, activeProducts, customers, lowStockVariants: lowStock.length, outOfStockVariants: lowStock.filter(x => x.available <= 0).length }, lowStock, recent }); }));
router.get('/categories', asyncRoute(async (_req, res) => {
  const [categories, counts] = await Promise.all([
    Category.find().sort('sortOrder name').lean(),
    Product.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
  ]);
  const totals = new Map(counts.map(row => [String(row._id), row.count]));
  ok(res, { items: categories.map(item => ({ ...item, productCount: totals.get(String(item._id)) ?? 0 })) });
}));
router.delete('/categories/:id', asyncRoute(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) throw fail(422, 'CATEGORY_INVALID', 'Invalid category ID.');
  // Check all products again, even if the admin list showed zero.
  if (await Product.exists({ category: id })) {
    throw fail(409, 'CATEGORY_IN_USE', 'Move all products out of this category first, including drafts and archived products.');
  }
  const item = await Category.findByIdAndDelete(id);
  if (!item) throw fail(404, 'NOT_FOUND', 'Category not found');
  await log(req, 'DELETE', 'Category', item.id, { name: item.name });
  ok(res, { deleted: true });
}));
router.post('/categories', asyncRoute(async (req, res) => { const input = categoryInput.parse(req.body); const item = await Category.create({ ...input, slug: input.slug ? slugify(input.slug) : slugify(input.name) }); await log(req, 'CREATE', 'Category', item.id); ok(res, { item }, 201); }));
router.patch('/categories/:id', asyncRoute(async (req, res) => { const input = categoryInput.partial().parse(req.body); const item = await Category.findByIdAndUpdate(req.params.id, { ...input, ...(input.slug && { slug: slugify(input.slug) }) }, { new: true, runValidators: true }); if (!item) throw fail(404, 'NOT_FOUND', 'Category not found'); await log(req, 'UPDATE', 'Category', item.id); ok(res, { item }); }));
router.get('/products', asyncRoute(async (req, res) => {
  const { page, limit } = parsePagination(req.query);
  const filter = req.query.status ? { status: z.string().parse(req.query.status) } : {};
  if (req.query.q) filter.$text = { $search: z.string().parse(req.query.q) };
  const [items, total] = await Promise.all([
    cataloguePage(filter, (page - 1) * limit, limit, true),
    Product.countDocuments(filter),
  ]);
  ok(res, { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));
router.patch('/products/:id/position', asyncRoute(async (req, res) => {
  const objectId = z.string().regex(/^[a-f\d]{24}$/i);
  const id = objectId.parse(req.params.id);
  const { neighbor, delta } = z.object({ neighbor: objectId, delta: z.union([z.literal(-1), z.literal(1)]) }).parse(req.body);
  const position = await moveProduct(id, neighbor, delta);
  await log(req, 'PRODUCT_MOVE', 'Product', id, { position });
  ok(res, { position });
}));
router.post('/products/editor', asyncRoute(async (req, res) => saveEditor(req, res, null)));
router.patch('/products/:id/editor', asyncRoute(async (req, res) => { const item = await Product.findById(req.params.id); if (!item) throw fail(404, 'NOT_FOUND', 'Product not found'); await saveEditor(req, res, item); }));
router.post('/products', asyncRoute(async (req, res) => {
  const input = productInput.parse(req.body);
  if (input.pricingMode) {
    try { input.variants = calculateVariantPrices(input); }
    catch (error) { throw fail(422, 'PRICING_INVALID', error.message); }
  }
  if (input.status === 'PUBLISHED') input.publishedAt = new Date();
  const item = await Product.create({ ...input, slug: slugify(input.slug || input.name) });
  await log(req, 'CREATE', 'Product', item.id);
  ok(res, { item }, 201);
}));
router.get('/products/:id', asyncRoute(async (req, res) => { const item = await Product.findById(req.params.id).populate('category', 'name'); if (!item) throw fail(404, 'NOT_FOUND', 'Product not found'); ok(res, { item }); }));
router.delete('/products/:id', asyncRoute(async (req, res) => {
  const id = z.string().regex(/^[a-f\d]{24}$/i).parse(req.params.id).toLowerCase();
  await catalogueWrite(async session => {
    // Dispatch still needs the live variant. Completed orders have their own item snapshots.
    const pending = await Order.exists({
      'items.product': id,
      status: { $in: ['PENDING_PAYMENT', 'PLACED', 'CONFIRMED', 'PROCESSING', 'PACKED'] },
    }).session(session);
    if (pending) throw fail(409, 'PRODUCT_IN_USE', 'This product is in an order awaiting dispatch. Unpublish it to stop new sales.');
    const item = await Product.findByIdAndDelete(id, { session });
    if (!item) throw fail(404, 'NOT_FOUND', 'Product not found.');
    await Cart.updateMany({ 'items.product': id }, { $pull: { items: { product: id } } }, { session });
    await Setting.updateOne({ key: 'catalogueOrder', 'value.ids': id }, { $pull: { 'value.ids': id } }, { session });
    await Setting.updateOne({ key: 'siteContent', 'value.catalogue.productIds': id }, { $pull: { 'value.catalogue.productIds': id } }, { session });
    for (const model of [LabReport, Certificate]) {
      await model.updateMany({ linkedProduct: id }, { $unset: { linkedProduct: 1 } }, { session });
    }
    await AuditLog.create([{ actor: req.user.id, action: 'DELETE', entity: 'Product', entityId: id, details: { name: item.name } }], { session });
  });
  ok(res, { deleted: true });
}));
router.patch('/products/:id/publication', asyncRoute(async (req, res) => {
  const { status } = z.object({ status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']) }).parse(req.body);
  const item = await Product.findById(req.params.id);
  if (!item) throw fail(404, 'NOT_FOUND', 'Product not found');
  if (status === 'PUBLISHED') {
    if (!await Category.exists({ _id: item.category, status: 'PUBLISHED' })) throw fail(422, 'PUBLICATION_INVALID', 'Choose a published category before publishing.');
    if (!item.shortDescription?.trim()) throw fail(422, 'PUBLICATION_INVALID', 'Add a product description before publishing.');
    if (!item.images?.some(image => image.url)) throw fail(422, 'PUBLICATION_INVALID', 'Add at least one product image before publishing.');
    if (!item.variants?.some(variant => variant.active)) throw fail(422, 'PUBLICATION_INVALID', 'Add at least one active packet variant before publishing.');
    if (item.variants.some(variant => variant.sellingPrice > variant.mrp)) throw fail(422, 'PUBLICATION_INVALID', 'Selling price cannot exceed the packet MRP.');
  }
  item.status = status;
  if (status === 'PUBLISHED' && !item.publishedAt) item.publishedAt = new Date();
  await item.save();
  await log(req, 'PRODUCT_PUBLICATION', 'Product', item.id, { status });
  ok(res, { item });
}));
router.patch('/products/:id', asyncRoute(async (req, res) => {
  const input = productInput.partial().parse(req.body);
  if (input.status === 'PUBLISHED') {
    const current = await Product.findById(req.params.id).select('publishedAt status');
    if (current && !current.publishedAt && current.status !== 'PUBLISHED') input.publishedAt = new Date();
  }
  const item = await Product.findByIdAndUpdate(req.params.id, { ...input, ...(input.slug && { slug: slugify(input.slug) }) }, { new: true, runValidators: true });
  if (!item) throw fail(404, 'NOT_FOUND', 'Product not found');
  await log(req, 'UPDATE', 'Product', item.id);
  ok(res, { item });
}));
router.post('/products/:id/inventory', asyncRoute(async (req, res) => { const { variantId, delta, reason } = z.object({ variantId: z.string(), delta: z.number().int().refine(x => x !== 0), reason: z.string().min(3).max(300) }).parse(req.body); const product = await Product.findById(req.params.id); const item = product?.variants.id(variantId); if (!item) throw fail(404, 'NOT_FOUND', 'Variant not found'); if (item.onHand + delta < item.reserved + item.allocated) throw fail(422, 'NEGATIVE_INVENTORY', 'Stock cannot fall below reserved and allocated packets'); item.onHand += delta; await product.save(); await InventoryTransaction.create({ product: product.id, variantId, delta, reason, actor: req.user.id }); await log(req, 'INVENTORY_ADJUSTMENT', 'Product', product.id, { variantId, delta, reason }); ok(res, { item: product }); }));
router.get('/orders', asyncRoute(async (req, res) => { const { page, limit } = parsePagination(req.query); const filter = req.query.status ? { status: req.query.status } : {}; const [items, total] = await Promise.all([Order.find(filter).sort('-createdAt').skip((page - 1) * limit).limit(limit), Order.countDocuments(filter)]); ok(res, { items, pagination: { page, limit, total } }); }));
const transitions = { PENDING_PAYMENT: ['PLACED', 'CANCELLED'], PLACED: ['CONFIRMED', 'CANCELLED'], CONFIRMED: ['PROCESSING', 'CANCELLED'], PROCESSING: ['PACKED', 'CANCELLED'], PACKED: ['SHIPPED'], SHIPPED: ['OUT_FOR_DELIVERY'], OUT_FOR_DELIVERY: ['DELIVERED'], DELIVERED: ['RETURN_REQUESTED'], RETURN_REQUESTED: ['RETURNED'] };
router.patch('/orders/:id/status', asyncRoute(async (req, res) => { const { status, note } = z.object({ status: z.string(), note: z.string().max(500).optional() }).parse(req.body); const order = await Order.findById(req.params.id); if (!order) throw fail(404, 'NOT_FOUND', 'Order not found'); if (!transitions[order.status]?.includes(status)) throw fail(422, 'INVALID_STATUS_TRANSITION', `Cannot move an order from ${order.status} to ${status}`); if (status === 'SHIPPED') { requireTransactionDatabase(); const session = await mongoose.startSession(); try { await session.withTransaction(async () => { for (const line of order.items) { const product = await Product.findById(line.product).session(session); const selected = product?.variants.id(line.variantId); if (!selected || selected.reserved < line.quantity || selected.onHand < line.quantity) throw fail(422, 'INVENTORY_INCONSISTENT', 'Unable to allocate product inventory'); selected.reserved -= line.quantity; selected.allocated += line.quantity; selected.onHand -= line.quantity; await product.save({ session }); await InventoryTransaction.create([{ product: product.id, variantId: selected.id, delta: -line.quantity, reason: `Dispatched ${order.orderNumber}`, actor: req.user.id }], { session }); } order.status = status; order.timeline.push({ status, note: note || 'Status updated by store', actor: 'ADMIN' }); await order.save({ session }); }); } finally { await session.endSession(); } } else { order.status = status; order.timeline.push({ status, note: note || 'Status updated by store', actor: 'ADMIN' }); if (status === 'DELIVERED') order.shipment.deliveredAt = new Date(); await order.save(); } await log(req, 'ORDER_STATUS', 'Order', order.id, { status }); ok(res, { order }); }));
router.patch('/orders/:id/shipment', asyncRoute(async (req, res) => { const input = z.object({ courier: z.string().min(2), awb: z.string().min(2), trackingUrl: z.string().url().optional(), dispatchedAt: z.string().datetime().optional(), estimatedDelivery: z.string().datetime().optional(), notes: z.string().max(500).optional() }).parse(req.body); const order = await Order.findById(req.params.id); if (!order) throw fail(404, 'NOT_FOUND', 'Order not found'); order.shipment = { ...order.shipment?.toObject?.(), ...input, dispatchedAt: input.dispatchedAt ? new Date(input.dispatchedAt) : order.shipment?.dispatchedAt, estimatedDelivery: input.estimatedDelivery ? new Date(input.estimatedDelivery) : order.shipment?.estimatedDelivery }; await order.save(); await log(req, 'SHIPMENT_UPDATE', 'Order', order.id); ok(res, { order }); }));
const managedDocument = (Model, label) => { router.get(`/${label}`, asyncRoute(async (_req, res) => ok(res, { items: await Model.find().sort('displayOrder') }))); router.post(`/${label}`, asyncRoute(async (req, res) => { const input = z.object({ title: z.string().min(2), issuingAuthority: z.string().optional(), laboratoryName: z.string().optional(), certificateNumber: z.string().optional(), batchNumber: z.string().optional(), description: z.string().optional(), documentUrl: z.string().url().optional(), displayOrder: z.number().int().optional(), status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(), issueDate: z.string().datetime().optional(), testingDate: z.string().datetime().optional(), expiryDate: z.string().datetime().optional(), parameters: z.array(z.string()).optional() }).parse(req.body); const item = await Model.create(input); await log(req, 'CREATE', Model.modelName, item.id); ok(res, { item }, 201); })); router.patch(`/${label}/:id`, asyncRoute(async (req, res) => { const item = await Model.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }); if (!item) throw fail(404, 'NOT_FOUND', `${Model.modelName} not found`); await log(req, 'UPDATE', Model.modelName, item.id); ok(res, { item }); })); };
managedDocument(LabReport, 'lab-reports'); managedDocument(Certificate, 'certificates');
router.get('/testimonials', asyncRoute(async (_req, res) => ok(res, { items: await Testimonial.find().sort('displayOrder') })));
router.post('/testimonials', asyncRoute(async (req, res) => { const input = z.object({ reviewerName: z.string().min(2), content: z.string().min(3), rating: z.number().int().min(1).max(5).optional(), reviewDate: z.string().datetime().optional(), sourceUrl: z.string().url(), status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(), displayOrder: z.number().int().optional() }).parse(req.body); const item = await Testimonial.create(input); ok(res, { item }, 201); }));
router.get('/coupons', asyncRoute(async (_req, res) => ok(res, { items: await Coupon.find().sort('-createdAt') })));
router.post('/coupons', asyncRoute(async (req, res) => { const input = z.object({ code: z.string().min(2), type: z.enum(['PERCENTAGE', 'FIXED']), value: z.number().int().positive(), minimumSpend: z.number().int().nonnegative().optional(), active: z.boolean().optional(), startsAt: z.string().datetime().optional(), endsAt: z.string().datetime().optional(), maxUses: z.number().int().positive().optional() }).parse(req.body); const item = await Coupon.create({ ...input, code: input.code.toUpperCase() }); ok(res, { item }, 201); }));
router.get('/settings', asyncRoute(async (_req, res) => { const rows = await Setting.find(); ok(res, { settings: Object.fromEntries(rows.map(x => [x.key, x.value])) }); }));
router.get('/site-content', asyncRoute(async (_req, res) => { const item = await Setting.findOne({ key: 'siteContent' }); ok(res, { content: item?.value || {} }); }));
router.put('/site-content', asyncRoute(async (req, res) => { const content = z.object({ content: z.object({}).passthrough() }).parse(req.body).content; await Setting.findOneAndUpdate({ key: 'siteContent' }, { value: content }, { upsert: true, new: true }); await log(req, 'SITE_CONTENT_UPDATE', 'Setting', 'siteContent'); ok(res, { content }); }));
router.put('/settings', asyncRoute(async (req, res) => { const input = z.object({ processVideoUrl: z.string().url().refine(value => value.startsWith('https://'), 'Use an HTTPS video URL').nullable().optional(), supportEmail: z.string().email().nullable().optional(), supportPhone: publicPhone, supportWhatsApp: publicPhone, showLabReports: z.boolean().optional(), showCertificates: z.boolean().optional(), googleBusinessUrl: z.string().url().nullable().optional(), googleReadReviewsUrl: z.string().url().nullable().optional(), googleWriteReviewUrl: z.string().url().nullable().optional(), shippingFlatRate: z.number().int().nonnegative().optional(), freeShippingThreshold: z.number().int().nonnegative().optional() }).parse(req.body); await Promise.all(Object.entries(input).map(([key, value]) => Setting.findOneAndUpdate({ key }, { value }, { upsert: true, new: true }))); await log(req, 'SETTINGS_UPDATE', 'Setting', 'store'); ok(res, { settings: input }); }));
router.get('/audit-logs', asyncRoute(async (_req, res) => ok(res, { items: await AuditLog.find().populate('actor', 'name email').sort('-createdAt').limit(100) })));
export default router;
