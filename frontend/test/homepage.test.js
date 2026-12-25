import { expect, it } from 'vitest';
import { homepageVisibility } from '../src/homepage.js';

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
