const API = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, '');

export const apiUrl = path => `${API}${path}`;

export function mediaUrl(path) {
  return new URL(path, new URL(API, window.location.origin)).href;
}

export async function request(path, { body, headers, ...options } = {}) {
  let response;
  try {
    response = await fetch(apiUrl(path), {
      ...options,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Could not connect to the store. Check your connection and try again.');
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok || payload?.success !== true || payload.data == null) {
    const message = payload?.error?.message;
    throw Object.assign(new Error(typeof message === 'string' ? message : 'The store could not complete this request. Try again.'), {
      status: response.status,
      code: payload?.error?.code,
    });
  }
  return payload.data;
}
