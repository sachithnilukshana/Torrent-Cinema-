const STORAGE_KEY_URL = 'torrent_cinema_backend_url';
const STORAGE_KEY_TOKEN = 'torrent_cinema_admin_token';

export function getDefaultBackendUrl() {
  return (import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000').replace(/\/+$/, '');
}

export function getBackendUrl() {
  const saved = localStorage.getItem(STORAGE_KEY_URL);
  return (saved || getDefaultBackendUrl()).replace(/\/+$/, '');
}

export function setBackendUrl(url) {
  const clean = String(url || '').trim().replace(/\/+$/, '');
  if (clean) {
    localStorage.setItem(STORAGE_KEY_URL, clean);
  } else {
    localStorage.removeItem(STORAGE_KEY_URL);
  }
  return getBackendUrl();
}

export function resetBackendUrl() {
  localStorage.removeItem(STORAGE_KEY_URL);
  return getDefaultBackendUrl();
}

export function getAdminToken() {
  return localStorage.getItem(STORAGE_KEY_TOKEN) || '';
}

export function setAdminToken(token) {
  if (token) {
    localStorage.setItem(STORAGE_KEY_TOKEN, token);
  } else {
    localStorage.removeItem(STORAGE_KEY_TOKEN);
  }
}

export function resolveMediaUrl(src) {
  if (!src) return '';
  if (/^https?:\/\//i.test(src) || src.startsWith('blob:')) return src;
  const base = getBackendUrl();
  return `${base}${src.startsWith('/') ? '' : '/'}${src}`;
}

async function request(path, { method = 'GET', body, token, baseUrl } = {}) {
  const url = `${(baseUrl || getBackendUrl()).replace(/\/+$/, '')}${path}`;
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || data.message || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export function checkHealth(baseUrl) {
  return request('/api/health', { baseUrl });
}

export function watchByAccessKey(accessKey) {
  return request(`/api/public/watch/${encodeURIComponent(accessKey.trim())}`);
}

export function loginAdmin(username, password) {
  return request('/api/auth/login', {
    method: 'POST',
    body: { username, password },
  });
}

export function fetchMovies(token) {
  return request('/api/movies', { token });
}

export function fetchMovieByHash(hash, token) {
  return request(`/api/movies/by-hash/${encodeURIComponent(hash.trim())}`, { token });
}

export function fetchMoviePlayback(id, token) {
  return request(`/api/movies/${encodeURIComponent(id)}/playback`, { token });
}

export function updateMovieMetadata(id, payload, token) {
  return request(`/api/movies/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload,
    token,
  });
}

