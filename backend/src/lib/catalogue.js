import { Product, Setting } from '../models/index.js';
import { fail } from './http.js';

// Website Content choices lead the catalogue until the next manual move.
async function catalogueOrder() {
  const rows = await Setting.find({ key: { $in: ['catalogueOrder', 'siteContent'] } })
    .select('key value.catalogue.productIds value.ids updatedAt').lean();
  const saved = rows.find(row => row.key === 'catalogueOrder');
  const content = rows.find(row => row.key === 'siteContent');
  const pins = content?.value?.catalogue?.productIds;
  const ids = [...new Set([...(Array.isArray(pins) ? pins.slice(0, 8) : []), ...(saved?.value?.ids ?? [])])];
  return { ids, saved, pins };
}

// Sort before paging so a move across a page boundary also changes the shop.
export async function cataloguePage(filter, skip, limit, admin = false) {
  const { ids } = await catalogueOrder();
  const fields = {};
  const sort = {};
  if (admin) {
    fields.live = { $eq: ['$status', 'PUBLISHED'] };
    sort.live = -1;
  }
  if (ids.length) {
    fields.position = { $let: {
      vars: { rank: { $indexOfArray: [{ $literal: ids }, { $toString: '$_id' }] } },
      in: { $cond: [{ $lt: ['$$rank', 0] }, ids.length, '$$rank'] },
    } };
    sort.position = 1;
  }
  const items = await Product.aggregate([
    { $match: filter },
    ...(Object.keys(fields).length ? [{ $addFields: fields }] : []),
    { $sort: { ...sort, createdAt: -1, _id: -1 } },
    { $skip: skip }, { $limit: limit },
    { $project: { live: 0, position: 0 } },
  ]);
  return Product.populate(items, { path: 'category', select: 'name slug' });
}

export async function moveProduct(id, neighbor, delta) {
  const { saved, pins, ids } = await catalogueOrder();
  const products = await Product.find({ status: 'PUBLISHED' }).select('_id').sort('-createdAt -_id').lean();
  const published = new Set(products.map(item => String(item._id)));
  const order = [...new Set([...ids.filter(key => published.has(key)), ...published])];
  const index = order.indexOf(id);
  const conflict = () => fail(409, 'ORDER_CHANGED', 'The catalogue changed. Refresh and try again.');
  if (index < 0 || order[index + delta] !== neighbor) throw conflict();
  order[index] = neighbor;
  order[index + delta] = id;
  const result = await Setting.updateOne(
    { key: 'catalogueOrder', ...(saved ? { updatedAt: saved.updatedAt } : { updatedAt: { $exists: false } }) },
    { $set: { value: { ids: order } } }, { upsert: !saved },
  );
  if (!result.matchedCount && !result.upsertedCount) throw conflict();
  // The new sequence already includes the pinned items. Keep other content intact.
  if (Array.isArray(pins)) {
    const update = await Setting.updateOne(
      { key: 'siteContent', 'value.catalogue.productIds': pins },
      { $unset: { 'value.catalogue.productIds': 1 } },
    );
    if (!update.matchedCount) throw conflict();
  }
  return index + delta + 1;
}
