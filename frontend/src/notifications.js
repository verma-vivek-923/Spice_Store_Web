let items = [];
let nextId = 0;
const listeners = new Set();
const timers = new Map();
export const TOAST_DURATION = 3500;

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getNotifications() {
  return items;
}

export function pauseNotification(id) {
  const timer = timers.get(id);
  if (timer) {
    globalThis.clearTimeout(timer.handle);
    const item = items.find(entry => entry.id === id);
    if (item) item.remaining = Math.max(0, item.remaining - (Date.now() - timer.started));
  }
  timers.delete(id);
}

export function dismissNotification(id) {
  pauseNotification(id);
  items = items.filter(item => item.id !== id);
  listeners.forEach(listener => listener());
}

export function resumeNotification(id) {
  pauseNotification(id);
  const item = items.find(entry => entry.id === id);
  if (item) {
    timers.set(id, { started: Date.now(), handle: globalThis.setTimeout(() => dismissNotification(id), item.remaining) });
  }
}

export function notify(type, message) {
  if (items.some(item => item.type === type && item.message === message)) return;
  const id = ++nextId;
  if (items.length >= 4) pauseNotification(items[0].id);
  items = [...items.slice(-3), { id, type, message, remaining: TOAST_DURATION }];
  listeners.forEach(listener => listener());
  resumeNotification(id);
}

export function withFeedback(action, successMessage) {
  return async (...args) => {
    try {
      await action(...args);
      if (successMessage) notify('success', successMessage);
    } catch (error) {
      notify('error', error.message);
    }
  };
}
