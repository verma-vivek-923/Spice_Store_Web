import { expect, it } from 'vitest';
import { displayLimits, homepageVisibility, moveItem, orderedKeys, productRequest, selectedItems } from '../src/homepage.js';

it('previews all optional sections without creating public records', () => {
  const sections = homepageVisibility(undefined, true);
  expect(sections).toMatchObject({
    showReports: true, showCertificates: true, showReviews: true,
    reports: [], certificates: [], testimonials: [], reviewLinks: { read: null, write: null },
  });
});

it('keeps reports and certificates independent and hides an empty review section in production', () => {
  const data = {
    qualityVisibility: { labReports: true, certificates: false },
    labReports: [{ title: 'Published report' }],
    certificates: [{ title: 'Hidden certificate' }],
  };
  expect(homepageVisibility(data, false)).toMatchObject({
    showReports: true, showCertificates: false, showReviews: false, certificates: [],
  });
  expect(homepageVisibility(data, true)).toMatchObject({ showCertificates: true, certificates: [] });
});

it('uses configured review links without displaying unsafe or unsourced links', () => {
  const data = {
    reviewLinks: { business: 'https://maps.google.com/example', write: 'javascript:example' },
    testimonials: [{ reviewerName: 'Unlinked' }, { reviewerName: 'Linked', sourceUrl: 'https://maps.google.com/example' }],
  };
  expect(homepageVisibility(data, false)).toMatchObject({
    showReviews: true, reviewLinks: { read: data.reviewLinks.business, write: null },
    testimonials: [{ reviewerName: 'Linked' }],
  });
  expect(homepageVisibility(data, false).testimonials).toHaveLength(1);
});

it('moves entries without mutating the original list or moving past either end', () => {
  const original = ['first', 'second', 'third'];
  const moved = moveItem(original, 0, 1);
  expect(moved).toEqual(['second', 'first', 'third']);
  expect(moveItem(moved, 1, -1)).toEqual(original);
  expect(moveItem(original, 0, -1)).toBe(original);
  expect(moveItem(original, 2, 1)).toBe(original);
  expect(orderedKeys(['phone', 'mail', 'chat'], ['chat', 'chat', 'old'])).toEqual(['chat', 'phone', 'mail']);
});

it('resolves ordered picks independently of query order and ignores missing records', () => {
  const items = Array.from({ length: 10 }, (_, index) => ({ _id: String(index) }));
  expect(productRequest()).toBe('/products?limit=100');
  expect(productRequest([])).toBeNull();
  expect(productRequest(['9', '1'])).toBe('/products?ids=9%2C1');
  expect(selectedItems(items, [], displayLimits.productIds)).toEqual([]);
  expect(selectedItems(items, ['9', '1', '1', 'missing', '3'], displayLimits.productIds)).toEqual([items[9], items[1], items[3]]);
});

it('shows up to eight products automatically or in the published order', () => {
  const items = Array.from({ length: 10 }, (_, i) => ({ _id: String(i) }));
  const ids = items.map(item => item._id).reverse();
  expect(selectedItems(items, undefined, displayLimits.productIds)).toEqual(items.slice(0, 8));
  expect(productRequest(ids)).toBe('/products?ids=' + encodeURIComponent(ids.slice(0, 8).join(',')));
  expect(selectedItems(items, ids, displayLimits.productIds).map(item => item._id)).toEqual(ids.slice(0, 8));
});

it('keeps quality and review restrictions when using custom selections', () => {
  const data = {
    homeContent: { siteContent: {
      quality: { reportIds: ['b', 'a'], certificateIds: ['c'] },
      reviews: { reviewIds: ['unsafe', 'third', 'first'] },
    } },
    qualityVisibility: { labReports: true, certificates: false },
    labReports: [{ _id: 'a' }, { _id: 'b' }, { _id: 'other' }],
    certificates: [{ _id: 'c' }],
    testimonials: [
      { _id: 'first', sourceUrl: 'https://example.test/1' },
      { _id: 'unsafe', sourceUrl: 'http://example.test/2' },
      { _id: 'third', sourceUrl: 'https://example.test/3' },
    ],
  };
  const visible = homepageVisibility(data, false);
  expect(visible.reports.map(item => item._id)).toEqual(['b', 'a']);
  expect(visible.showCertificates).toBe(false);
  expect(visible.testimonials.map(item => item._id)).toEqual(['third', 'first']);
  data.homeContent.siteContent.quality.reportIds = [];
  data.homeContent.siteContent.reviews.reviewIds = [];
  expect(homepageVisibility(data, false)).toMatchObject({ showReports: false, showReviews: false });
});
