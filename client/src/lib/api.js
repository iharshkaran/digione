export class ApiError extends Error {
  constructor(message, status, body) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

async function request(method, path, { body, form, params, binary } = {}) {
  const url = new URL(`/api${path}`, window.location.origin);
  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && value !== false) url.searchParams.set(key, String(value));
  });
  const headers = {};
  let payload;
  if (binary) {
    headers['Content-Type'] = binary.type || 'application/octet-stream';
    headers['X-File-Name'] = encodeURIComponent(binary.name || 'upload');
    payload = binary;
  } else if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  let response;
  try {
    response = await fetch(url, { method, headers, body: payload, credentials: 'include' });
  } catch {
    throw new ApiError('Could not reach Digione. Check that the backend services are running.', 0, null);
  }
  if (response.status === 204) return null;
  const text = await response.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = text; }
  }
  if (!response.ok) throw new ApiError(data?.message ?? data?.error ?? `Request failed (${response.status})`, response.status, data);
  return data;
}

export const api = {
  get: (path, params) => request('GET', path, { params }),
  post: (path, body) => request('POST', path, { body }),
  put: (path, body) => request('PUT', path, { body }),
  patch: (path, body) => request('PATCH', path, { body }),
  del: (path) => request('DELETE', path),
  postForm: (path, form) => request('POST', path, { form }),
  patchForm: (path, form) => request('PATCH', path, { form }),
  postBlob: (path, file) => request('POST', path, { binary: file }),
};
