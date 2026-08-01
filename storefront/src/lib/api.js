import axios from 'axios';
import { TOKEN_STORAGE_KEY } from './constants';

export const API_BASE_URL = import.meta.env.VITE_API_URL || '';

/* ------------------------------------------------------------------ */
/* Token store — the access token is the ONLY thing we put in storage. */
/* ------------------------------------------------------------------ */

let accessToken = null;

function readStoredToken() {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function getAccessToken() {
  if (accessToken === null) accessToken = readStoredToken();
  return accessToken;
}

export function setAccessToken(token) {
  accessToken = token || null;
  try {
    if (token) window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    /* storage unavailable (private mode) — memory token still works */
  }
}

export function clearAccessToken() {
  setAccessToken(null);
}

/* ------------------------------------------------------------------ */
/* Auth event bus — lets AuthContext react to interceptor outcomes.    */
/* ------------------------------------------------------------------ */

export const AUTH_EVENTS = {
  UNAUTHENTICATED: 'dyd:unauthenticated',
  PENDING_APPROVAL: 'dyd:pending-approval',
  BLOCKED: 'dyd:blocked',
};

function emit(name, detail) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

export function onAuthEvent(name, handler) {
  window.addEventListener(name, handler);
  return () => window.removeEventListener(name, handler);
}

/* ------------------------------------------------------------------ */
/* Normalised error                                                    */
/* ------------------------------------------------------------------ */

export class ApiError extends Error {
  constructor({ message, code, status, details, isNetwork = false }) {
    super(message || 'Something went wrong. Please try again.');
    this.name = 'ApiError';
    this.code = code || 'SERVER_ERROR';
    this.status = status ?? 0;
    this.details = details || [];
    this.isNetwork = isNetwork;
  }

  /** Field → message map, handy for react-hook-form setError. */
  get fieldErrors() {
    const map = {};
    for (const item of this.details) {
      if (item?.field) map[item.field] = item.message;
    }
    return map;
  }
}

function toApiError(error) {
  if (error instanceof ApiError) return error;
  if (axios.isAxiosError?.(error)) {
    if (!error.response) {
      return new ApiError({
        message: 'We could not reach the Dayedes servers. Check your connection and try again.',
        code: 'NETWORK_ERROR',
        isNetwork: true,
      });
    }
    const body = error.response.data;
    const payload = body?.error || {};
    return new ApiError({
      message: payload.message || body?.message || error.message,
      code: payload.code,
      status: error.response.status,
      details: payload.details,
    });
  }
  return new ApiError({ message: error?.message });
}

/* ------------------------------------------------------------------ */
/* Axios instance                                                      */
/* ------------------------------------------------------------------ */

export const http = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  withCredentials: true,
  timeout: 20000,
  headers: { Accept: 'application/json' },
});

http.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/**
 * Endpoints where a 401 means "those credentials are wrong", not "your token
 * expired" — never burn a refresh on them or the user sees the wrong message.
 */
const NO_REFRESH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/forgot-password',
  '/auth/reset-password',
];

function skipsRefresh(config) {
  const url = config?.url || '';
  return Boolean(config?.__skipRefresh) || NO_REFRESH_PATHS.some((path) => url.startsWith(path));
}

/* --- refresh-once queue --- */
let refreshPromise = null;

async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${API_BASE_URL}/api/auth/refresh`, {}, { withCredentials: true })
      .then((res) => {
        const token = res.data?.data?.accessToken || res.data?.accessToken;
        if (!token) throw new Error('No access token in refresh response');
        setAccessToken(token);
        return token;
      })
      .finally(() => {
        // release the lock on the next tick so parallel 401s share this result
        setTimeout(() => {
          refreshPromise = null;
        }, 0);
      });
  }
  return refreshPromise;
}

http.interceptors.response.use(
  (response) => {
    const body = response.data;
    // Unwrap the { success, data, meta } envelope.
    if (body && typeof body === 'object' && 'success' in body && 'data' in body) {
      return { data: body.data, meta: body.meta ?? null, status: response.status };
    }
    return { data: body, meta: null, status: response.status };
  },
  async (error) => {
    const original = error.config || {};
    const status = error.response?.status;
    const code = error.response?.data?.error?.code;

    if (status === 401 && !original.__isRetry && !skipsRefresh(original)) {
      original.__isRetry = true;
      try {
        const token = await refreshAccessToken();
        original.headers = { ...original.headers, Authorization: `Bearer ${token}` };
        return await http.request(original);
      } catch {
        clearAccessToken();
        emit(AUTH_EVENTS.UNAUTHENTICATED);
        return Promise.reject(
          new ApiError({
            message: 'Your session has expired. Please sign in again.',
            code: 'UNAUTHENTICATED',
            status: 401,
          }),
        );
      }
    }

    if (status === 401 && !skipsRefresh(original)) {
      clearAccessToken();
      emit(AUTH_EVENTS.UNAUTHENTICATED);
    }

    if (status === 403 && code === 'PENDING_APPROVAL') {
      emit(AUTH_EVENTS.PENDING_APPROVAL, { message: error.response?.data?.error?.message });
    }

    if (status === 403 && (code === 'REJECTED' || code === 'SUSPENDED')) {
      emit(AUTH_EVENTS.BLOCKED, {
        code,
        message: error.response?.data?.error?.message,
      });
    }

    return Promise.reject(toApiError(error));
  },
);

/* ------------------------------------------------------------------ */
/* Thin verb helpers — every one resolves to { data, meta }.           */
/* ------------------------------------------------------------------ */

export const api = {
  get: (url, config) => http.get(url, config),
  post: (url, body, config) => http.post(url, body, config),
  put: (url, body, config) => http.put(url, body, config),
  patch: (url, body, config) => http.patch(url, body, config),
  delete: (url, config) => http.delete(url, config),
};

export default api;
