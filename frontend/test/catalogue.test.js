import { expect, it } from 'vitest';
import { sortCatalogue } from '../src/catalogue.js';

const items = [
  { name: 'A', status: 'DRAFT' },
  { name: 'Z', status: 'PUBLISHED', publishedAt: '2026-03-03' },
  { name: 'B', status: 'ARCHIVED', publishedAt: '2026-04-04' },
  { name: 'M', status: 'PUBLISHED' },
  { name: 'C', status: 'PUBLISHED', publishedAt: '2026-02-02' },
];

it.each([
  ['manual', 'ZMCAB'],
  ['name', 'CMZAB'],
  ['oldest', 'CZMBA'],
  ['newest', 'ZCMBA'],
])('keeps unpublished products below live ones under %s sorting without changing store order', (sort, names) => {
  expect(sortCatalogue(items, sort).map(item => item.name).join('')).toBe(names);
  expect(items.map(item => item.name).join('')).toBe('AZBMC');
});
