let items = [];
let nextId = 0;
const listeners = new Set();
const timers = new Map();

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getNotifications() {
  return items;
}

export function pauseNotification(id) {
  globalThis.clearTimeout(timers.get(id));
  timers.delete(id);
}

export function dismissNotification(id) {
  pauseNotification(id);
  items = items.filter(item => item.id !== id);
  listeners.forEach(listener => listener());
}

export function resumeNotification(id) {
  pauseNotification(id);
  if (items.some(item => item.id === id && item.type === 'success')) {
    timers.set(id, globalThis.setTimeout(() => dismissNotification(id), 5000));
  }
}

export function notify(type, message) {
  if (items.some(item => item.type === type && item.message === message)) return;
  const id = ++nextId;
  if (items.length >= 4) pauseNotification(items[0].id);
  items = [...items.slice(-3), { id, type, message }];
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
