import { afterEach, expect, it, vi } from 'vitest';
import { request, uploadFile } from '../src/api.js';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function untilAborted(signal) {
  return new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
}

it('bounds the wait for the response body without resubmitting an order', async () => {
  vi.useFakeTimers();
  const fetch = vi.fn(async (_, { signal }) => ({ ok: true, json: () => untilAborted(signal) }));
  vi.stubGlobal('fetch', fetch);
  const result = request('/orders/checkout', { method: 'POST', timeout: 500 });
  const failure = expect(result).rejects.toMatchObject({ code: 'TIMEOUT' });
  await vi.advanceTimersByTimeAsync(500);
  await failure;
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

it('preserves search cancellation and clears the deadline', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', (_, { signal }) => untilAborted(signal));
  const controller = new AbortController();
  const result = request('/products', { signal: controller.signal });
  controller.abort();
  await expect(result).rejects.toMatchObject({ name: 'AbortError' });
  expect(vi.getTimerCount()).toBe(0);
});

it('allows a successful retry after an invalid response', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => JSON.parse('invalid') })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, data: { items: [] } }) }));
  await expect(request('/products')).rejects.toThrow(/try again/i);
  await expect(request('/products')).resolves.toEqual({ items: [] });
  expect(vi.getTimerCount()).toBe(0);
});

function startUpload() {
  const xhr = { upload: {}, open: vi.fn(), setRequestHeader: vi.fn(), send: vi.fn() };
  vi.stubGlobal('window', { XMLHttpRequest: class { constructor() { return xhr; } } });
  const progress = vi.fn();
  const result = uploadFile('/admin/product-images', { type: 'image/png' }, progress);
  return { xhr, result, progress };
}

it('waits for server confirmation after sending the last byte', async () => {
  const { xhr, result, progress } = startUpload();
  const complete = vi.fn();
  result.then(complete);
  xhr.upload.onprogress({ lengthComputable: true, loaded: 2, total: 4 });
  xhr.upload.onload();
  expect(progress.mock.calls).toEqual([[0.5], [1]]);
  await Promise.resolve();
  expect(complete).not.toHaveBeenCalled();
  xhr.status = 201;
  xhr.responseText = JSON.stringify({ data: { url: '/images/product.png' } });
  xhr.onload();
  await expect(result).resolves.toEqual({ url: '/images/product.png' });
});

it.each(['ontimeout', 'onerror', 'onabort'])('settles the upload on %s', async event => {
  const { xhr, result } = startUpload();
  expect(xhr.timeout).toBeGreaterThan(0);
  xhr[event]();
  await expect(result).rejects.toThrow(/try again/i);
});
