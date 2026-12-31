const API = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, '');

export const apiUrl = path => `${API}${path}`;

export function mediaUrl(path) {
  return new globalThis.URL(path, new globalThis.URL(API, window.location.origin)).href;
}

export async function request(path, { body, headers, signal, timeout = 25000, ...options } = {}) {
  const controller = new globalThis.AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel, { once: true });
  let expired = false;
  const timer = globalThis.setTimeout(() => { expired = true; cancel(); }, timeout);
  let response, payload;
  try {
    response = await fetch(apiUrl(path), {
      ...options, signal: controller.signal,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    payload = await response.json();
  } catch (error) {
    if (expired) throw Object.assign(new Error(options.method && options.method !== 'GET'
      ? 'The store took too long to respond. Check whether the change went through before retrying.'
      : 'The store took too long to respond. Please try again.'), { code: 'TIMEOUT' });
    if (error.name === 'AbortError') throw error;
    if (!response) throw new Error('Could not connect to the store. Check your connection and try again.');
  } finally {
    globalThis.clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
  if (!response.ok || payload?.success !== true || payload.data == null) {
    const message = payload?.error?.message;
    throw Object.assign(new Error(typeof message === 'string' ? message : 'The store could not complete this request. Try again.'), {
      status: response.status, code: payload?.error?.code,
    });
  }
  return payload.data;
}

// XHR reports bytes sent. Reaching 100% still leaves server-side processing.
export function uploadFile(path, file, progress) {
  return new Promise((resolve, reject) => {
    const xhr = new window.XMLHttpRequest();
    xhr.open('POST', apiUrl(path));
    xhr.withCredentials = true;
    xhr.timeout = 120000;
    xhr.setRequestHeader('Content-Type', file.type);
    xhr.upload.onprogress = event => {
      if (event.lengthComputable && event.total) progress(event.loaded / event.total);
    };
    xhr.upload.onload = () => progress(1);
    xhr.ontimeout = () => reject(new Error('Upload timed out. Check your connection and try again.'));
    xhr.onerror = xhr.onabort = () => reject(new Error('Upload interrupted. Please try again.'));
    xhr.onload = () => {
      let payload;
      try { payload = JSON.parse(xhr.responseText); }
      catch { return reject(new Error('Upload returned an invalid response.')); }
      if (xhr.status < 200 || xhr.status >= 300 || !payload?.data?.url) {
        reject(new Error(payload?.error?.message || 'Upload failed. Please try again.'));
      } else resolve(payload.data);
    };
    xhr.send(file);
  });
}
