/**
 * The demo axios adapter.
 *
 * Installed as `http.defaults.adapter`, so every interceptor in `src/lib/api.js`
 * — Bearer injection, the `{ success, data, meta }` unwrap, `ApiError` mapping,
 * the 401 refresh queue — keeps working untouched. From their point of view the
 * network simply answered.
 */

import { matchRoute } from './routes';
import { DemoError } from './store';

/** Loading skeletons and optimistic updates only read as real with latency. */
const MIN_LATENCY_MS = 120;
const MAX_LATENCY_MS = 320;

const latency = () =>
  MIN_LATENCY_MS + Math.floor(Math.random() * (MAX_LATENCY_MS - MIN_LATENCY_MS + 1));

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/* ------------------------------------------------------------------ */
/* Request normalisation                                               */
/* ------------------------------------------------------------------ */

/**
 * Reduces whatever axios hands us to a bare API path: absolute or relative URL,
 * with or without the `baseURL`, with or without the `/api` prefix and query.
 */
function toApiPath(config) {
  let url = String(config.url ?? '');
  const base = String(config.baseURL ?? '');

  if (/^https?:\/\//i.test(url)) {
    url = url.replace(/^https?:\/\/[^/]+/i, '');
  } else if (base && url.startsWith(base)) {
    url = url.slice(base.length);
  } else if (base) {
    const basePath = /^https?:\/\//i.test(base) ? base.replace(/^https?:\/\/[^/]+/i, '') : base;
    if (basePath && url.startsWith(basePath)) url = url.slice(basePath.length);
    else if (basePath) url = `${basePath.replace(/\/$/, '')}/${url.replace(/^\//, '')}`;
  }

  const [pathname, search = ''] = url.split('?');
  let path = pathname.replace(/\/$/, '') || '/';
  if (!path.startsWith('/')) path = `/${path}`;
  if (path === '/api') path = '/';
  else if (path.startsWith('/api/')) path = path.slice(4);

  return { path, search };
}

/** `config.params` merged over anything already serialised into the URL. */
function toQuery(config, search) {
  const query = {};
  if (search) {
    new URLSearchParams(search).forEach((value, key) => {
      query[key] = value;
    });
  }
  const params = config.params;
  if (params instanceof URLSearchParams) {
    params.forEach((value, key) => {
      query[key] = value;
    });
  } else if (params && typeof params === 'object') {
    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') return;
      query[key] = Array.isArray(value) ? value.join(',') : value;
    });
  }
  return query;
}

/** `config.data` is a JSON string for object bodies and undefined otherwise. */
function toBody(config) {
  const { data } = config;
  if (data === undefined || data === null || data === '') return undefined;
  if (typeof data === 'string') {
    try {
      return JSON.parse(data);
    } catch {
      return data;
    }
  }
  if (typeof FormData !== 'undefined' && data instanceof FormData) {
    return Object.fromEntries(data.entries());
  }
  return data;
}

/* ------------------------------------------------------------------ */
/* Responses                                                           */
/* ------------------------------------------------------------------ */

function success(config, payload, status = 200) {
  return {
    data: { success: true, data: payload.data, meta: payload.meta ?? undefined },
    status,
    statusText: status === 201 ? 'Created' : 'OK',
    headers: {},
    config,
    request: { demo: true },
  };
}

/** Axios-shaped so `toApiError` in `src/lib/api.js` maps it exactly as usual. */
function failure(config, { status, code, message, details = [] }) {
  return Object.assign(new Error(message), {
    isAxiosError: true,
    code,
    config,
    request: { demo: true },
    response: {
      status,
      statusText: code,
      data: { success: false, error: { code, message, details } },
      headers: {},
      config,
    },
    toJSON: () => ({ message, code, status }),
  });
}

/* ------------------------------------------------------------------ */
/* The adapter                                                         */
/* ------------------------------------------------------------------ */

export function demoAdapter(config) {
  return new Promise((resolve, reject) => {
    const method = String(config.method ?? 'get').toUpperCase();
    const { path, search } = toApiPath(config);

    const run = () => {
      const matched = matchRoute(method, path);

      if (!matched) {
        reject(
          failure(config, {
            status: 404,
            code: 'NOT_FOUND',
            message: `Demo mode has no handler for ${method} ${path}. Add it to src/lib/demo/routes.js.`,
          }),
        );
        return;
      }

      try {
        const result = matched.route.handler({
          params: matched.params,
          query: toQuery(config, search),
          body: toBody(config),
          config,
          path,
          method,
        });
        resolve(success(config, result ?? { data: null }, result?.status ?? 200));
      } catch (error) {
        if (error instanceof DemoError) {
          reject(
            failure(config, {
              status: error.status,
              code: error.code,
              message: error.message,
              details: error.details,
            }),
          );
          return;
        }
        // A genuine bug in a handler should be loud, not a silent undefined.
        console.error('[demo] handler threw', method, path, error);
        reject(
          failure(config, {
            status: 500,
            code: 'SERVER_ERROR',
            message: error?.message || 'The demo handler failed unexpectedly.',
          }),
        );
      }
    };

    sleep(latency()).then(run);
  });
}

export default demoAdapter;
