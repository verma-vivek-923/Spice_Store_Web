import { afterEach, expect, it, vi } from 'vitest';
import { request } from '../src/api.js';
import { dismissNotification, getNotifications, notify, withFeedback } from '../src/notifications.js';

afterEach(() => {
  for (const item of getNotifications()) dismissNotification(item.id);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('reports a rejected action once and never shows its success message', async () => {
  const save = withFeedback(async () => { throw new Error('Unable to save category'); }, 'Category created.');
  await save();
  await save();
  expect(getNotifications()).toMatchObject([{ type: 'error', message: 'Unable to save category' }]);
});

it('dismisses successful actions automatically while keeping warnings readable', async () => {
  vi.useFakeTimers();
  await withFeedback(async () => {}, 'Shipment saved.')();
  notify('warning', 'Check the tracking number.');
  vi.advanceTimersByTime(5000);
  expect(getNotifications()).toMatchObject([{ type: 'warning' }]);
});

it('preserves the credential error returned by the API', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
    success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect' },
  }), { status: 401 })));
  await expect(request('/auth/login', { method: 'POST' })).rejects.toMatchObject({
    status: 401, message: 'Email or password is incorrect',
  });
});

it('shows a useful message if a proxy responds with HTML instead of JSON', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<h1>Bad gateway</h1>', { status: 502 })));
  await expect(request('/auth/login', { method: 'POST' })).rejects.toThrow('The store could not complete this request.');
});
