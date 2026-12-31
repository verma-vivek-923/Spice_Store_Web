export function publicLink(value) {
  try {
    const url = new globalThis.URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

export const displayLimits = { productIds: 8, reportIds: 3, certificateIds: 3, reviewIds: 6 };
export const contactKeys = ['supportPhone', 'supportWhatsApp', 'supportEmail'];
export const qualityKeys = ['reports', 'certificates'];

export function orderedKeys(keys, order) {
  const valid = Array.isArray(order) ? order.filter(key => keys.includes(key)) : [];
  return [...new Set([...valid, ...keys])];
}

export function moveItem(items, index, delta) {
  const target = index + delta;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return items;
  const next = items.slice();
  next.splice(target, 0, ...next.splice(index, 1));
  return next;
}

export function selectedItems(items, ids, limit) {
  if (!Array.isArray(ids)) return items.slice(0, limit);
  const byId = new Map(items.map(item => [item._id, item]));
  return [...new Set(ids)].slice(0, limit).map(id => byId.get(id)).filter(Boolean);
}

export function productRequest(ids) {
  if (!Array.isArray(ids)) return '/products?limit=100';
  const selection = ids.slice(0, displayLimits.productIds);
  return selection.length ? '/products?ids=' + encodeURIComponent(selection.join(',')) : null;
}

export function homepageVisibility(data, preview) {
  const site = data?.homeContent?.siteContent;
  const reports = data?.qualityVisibility?.labReports === true
    ? selectedItems(data.labReports ?? [], site?.quality?.reportIds, displayLimits.reportIds) : [];
  const certificates = data?.qualityVisibility?.certificates === true
    ? selectedItems(data.certificates ?? [], site?.quality?.certificateIds, displayLimits.certificateIds) : [];
  const reviewLinks = {
    read: publicLink(data?.reviewLinks?.read) ?? publicLink(data?.reviewLinks?.business),
    write: publicLink(data?.reviewLinks?.write),
  };
  const sourced = (data?.testimonials ?? []).filter(item => publicLink(item.sourceUrl));
  const testimonials = selectedItems(sourced, site?.reviews?.reviewIds, displayLimits.reviewIds);
  return {
    reports,
    certificates,
    testimonials,
    reviewLinks,
    showReports: preview || reports.length > 0,
    showCertificates: preview || certificates.length > 0,
    showReviews: preview || testimonials.length > 0 || Boolean(reviewLinks.read || reviewLinks.write),
  };
}
