import { loadAuthState } from './auth-store.js';

export function normalizeBaseUrl(input) {
  return (String(input || process.env.PCCLI_BASE_URL || 'http://127.0.0.1:8090').trim() || 'http://127.0.0.1:8090').replace(/\/+$/, '');
}

function ensureObject(value) {
  return value && typeof value === 'object' ? value : {};
}

async function requestJson(baseUrl, path, { method = 'GET', body = undefined, query = undefined, token = '' } = {}) {
  const url = new URL(baseUrl + path);
  if (query && typeof query === 'object') {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === '') {
        continue;
      }
      url.searchParams.set(key, String(value));
    }
  }

  const headers = {
    Accept: 'application/json'
  };
  if (token) {
    headers.Authorization = token;
  }

  let payload;
  if (body !== undefined) {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    if (isFormData) {
      payload = body;
    } else {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
  }

  const response = await fetch(url, {
    method,
    headers,
    body: payload
  });

  const text = await response.text();
  let parsed;
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = { raw: text };
  }

  if (!response.ok) {
    const error = new Error(`HTTP ${response.status}`);
    error.status = response.status;
    error.response = ensureObject(parsed);
    throw error;
  }

  return ensureObject(parsed);
}

export function createClient(baseUrlInput) {
  const baseUrl = normalizeBaseUrl(baseUrlInput);
  const loaded = loadAuthState();
  let token = loaded.token || '';
  let user = loaded.user || null;

  function authToken() {
    const envToken = String(process.env.PCCLI_TOKEN || '').trim();
    return envToken || token;
  }

  return {
    baseUrl,
    authStore: {
      get token() {
        return authToken();
      },
      get user() {
        return user;
      },
      get isValid() {
        return !!authToken();
      }
    },
    send(path, options = {}) {
      const hasExplicitToken = Object.prototype.hasOwnProperty.call(options, 'token');
      const resolvedToken = hasExplicitToken ? options.token : authToken();
      return requestJson(baseUrl, path, { ...options, token: resolvedToken });
    },
    saveAuth(nextToken, nextUser) {
      token = String(nextToken || '');
      user = nextUser || null;
    },
    clearAuth() {
      token = '';
      user = null;
    }
  };
}
