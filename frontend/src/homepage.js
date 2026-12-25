export function publicLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

export function homepageVisibility(data, preview) {
  const reports = data?.qualityVisibility?.labReports === true ? data.labReports ?? [] : [];
  const certificates = data?.qualityVisibility?.certificates === true ? data.certificates ?? [] : [];
  const reviewLinks = {
    read: publicLink(data?.reviewLinks?.read) ?? publicLink(data?.reviewLinks?.business),
    write: publicLink(data?.reviewLinks?.write),
  };
  const testimonials = (data?.testimonials ?? []).filter(item => publicLink(item.sourceUrl));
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
