import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('uses the configured backend for API requests and uploaded media', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'https://backend.example/api/v1/');
  vi.stubGlobal('window', { location: { origin: 'https://store.example' } });
  const { apiUrl, mediaUrl } = await import('../src/api.js');
  expect(apiUrl('/admin/product-images')).toBe('https://backend.example/api/v1/admin/product-images');
  expect(mediaUrl('/uploads/photo.png')).toBe('https://backend.example/uploads/photo.png');
});

it('keeps same-origin URLs when no backend URL is configured', async () => {
  vi.stubEnv('VITE_API_BASE_URL', '');
  vi.stubGlobal('window', { location: { origin: 'https://store.example' } });
  const { apiUrl, mediaUrl } = await import('../src/api.js');
  expect(apiUrl('/products')).toBe('/api/v1/products');
  expect(mediaUrl('/uploads/photo.png')).toBe('https://store.example/uploads/photo.png');
});
