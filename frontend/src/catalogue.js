import { request } from './api.js';

export async function loadCatalogue({ signal }) {
  const items = [];
  let page = 1;
  let pages;
  do {
    const result = await request('/admin/products?limit=100&page=' + page, { signal });
    items.push(...result.items);
    pages = result.pagination?.pages ?? 1;
    page++;
  } while (page <= pages);
  return { items };
}

export function sortCatalogue(items, sort) {
  const compare = (a, b) => {
    if (sort === 'name') return a.name.localeCompare(b.name, 'en', { numeric: true, sensitivity: 'base' });
    if (sort === 'newest' || sort === 'oldest') {
      if (!a.publishedAt || !b.publishedAt) return Number(!!b.publishedAt) - Number(!!a.publishedAt);
      return (Date.parse(a.publishedAt) - Date.parse(b.publishedAt)) * (sort === 'newest' ? -1 : 1);
    }
    return 0;
  };
  return [...items].sort((a, b) => Number(b.status === 'PUBLISHED') - Number(a.status === 'PUBLISHED') || compare(a, b));
}
