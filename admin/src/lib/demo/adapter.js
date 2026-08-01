/**
 * ---------------------------------------------------------------------------
 * DEMO ADAPTER
 * ---------------------------------------------------------------------------
 * An axios adapter that answers from the in-memory store instead of the
 * network. Everything above it — interceptors, the `{ success, data, meta }`
 * unwrap, `ApiError` mapping, token handling — keeps working untouched,
 * because from its point of view the network simply answered.
 */
import { ROUTES, matchRoute } from './routes'
import { DemoError, getStore } from './store'

const MIN_LATENCY = 120
const MAX_LATENCY = 320

const delay = (ms) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms === undefined ? MIN_LATENCY + Math.random() * (MAX_LATENCY - MIN_LATENCY) : ms)
  })

/**
 * Uploads report progress so the dropzone bars actually animate — a custom
 * adapter never receives the XHR events the real client relies on.
 */
async function simulateUpload(config) {
  const size = config.data && typeof config.data.size === 'number' ? config.data.size : 0
  const total = size || 512 * 1024
  const steps = 8
  for (let step = 1; step <= steps; step += 1) {
    await delay(60 + Math.random() * 50)
    config.onUploadProgress({
      loaded: Math.round((total * step) / steps),
      total,
      lengthComputable: true,
    })
  }
}

/** Strips the origin and the `/api` prefix so route patterns stay contract-shaped. */
export function normalisePath(rawUrl = '', baseURL = '') {
  let url = String(rawUrl || '')
  if (/^https?:\/\//i.test(url)) {
    try {
      url = new URL(url).pathname
    } catch {
      url = url.replace(/^https?:\/\/[^/]+/i, '')
    }
  } else if (!url.startsWith('/')) {
    url = `/${url}`
  }
  // Any base path the client prepends (`/api`) is not part of the contract paths.
  const base = String(baseURL || '')
    .replace(/^https?:\/\/[^/]+/i, '')
    .replace(/\/+$/, '')
  if (base && url.startsWith(base)) url = url.slice(base.length)
  url = url.replace(/^\/api(?=\/|$)/, '')
  url = url.split('?')[0].replace(/(.)\/+$/, '$1')
  return url.startsWith('/') ? url : `/${url}`
}

function normaliseParams(params) {
  if (!params) return {}
  if (typeof URLSearchParams !== 'undefined' && params instanceof URLSearchParams) {
    return Object.fromEntries(params.entries())
  }
  const out = {}
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    out[key] = value
  }
  return out
}

function normaliseBody(data) {
  if (data === undefined || data === null) return {}
  if (typeof FormData !== 'undefined' && data instanceof FormData) return data
  if (typeof Blob !== 'undefined' && data instanceof Blob) return data
  if (typeof data === 'string') {
    try {
      return JSON.parse(data)
    } catch {
      return data
    }
  }
  return data
}

function axiosResponse(config, payload, { status = 200, headers = {} } = {}) {
  return {
    data: payload,
    status,
    statusText: status === 201 ? 'Created' : 'OK',
    headers,
    config,
    request: null,
  }
}

function axiosError(config, { status, code, message, details }) {
  return Object.assign(new Error(message), {
    isAxiosError: true,
    config,
    request: null,
    response: {
      status,
      statusText: message,
      data: { success: false, error: { code, message, details: details || [] } },
      headers: {},
      config,
    },
    toJSON: () => ({ message, status, code }),
  })
}

/**
 * The adapter itself. Installed as `http.defaults.adapter` (and on the bare
 * axios default, so the presigned-PUT upload and the token-refresh call
 * resolve too).
 */
export function demoAdapter(config) {
  const method = String(config.method || 'get').toLowerCase()
  const path = normalisePath(config.url, config.baseURL)
  const query = normaliseParams(config.params)
  const body = normaliseBody(config.data)

  return (async () => {
    if (typeof config.onUploadProgress === 'function') await simulateUpload(config)
    else await delay()

    const match = matchRoute(method, path)
    if (!match) {
      throw axiosError(config, {
        status: 404,
        code: 'NOT_FOUND',
        message: `Demo mode: no handler for ${method.toUpperCase()} ${path}`,
        details: [
          {
            field: 'route',
            message: `${method.toUpperCase()} ${path} is not in the demo route table (${ROUTES.length} routes registered).`,
          },
        ],
      })
    }

    let result
    try {
      result = await match.route.handler({
        params: match.params,
        query,
        body,
        config,
        store: getStore(),
        path,
        method,
      })
    } catch (error) {
      if (error instanceof DemoError) {
        throw axiosError(config, {
          status: error.status,
          code: error.code,
          message: error.message,
          details: error.details,
        })
      }
      throw axiosError(config, {
        status: 500,
        code: 'SERVER_ERROR',
        message: `Demo mode: ${error?.message || 'handler failed'} (${method.toUpperCase()} ${path})`,
        details: [],
      })
    }

    // Binary/CSV endpoints resolve with a real Blob so downloads actually work.
    if (result && typeof Blob !== 'undefined' && result.blob instanceof Blob) {
      return axiosResponse(config, result.blob, {
        headers: {
          'content-type': result.blob.type || 'application/octet-stream',
          'content-disposition': `attachment; filename="${result.filename || 'download.csv'}"`,
        },
      })
    }

    const status = result?.status ?? 200
    const payload = { success: true, data: result?.data ?? null }
    if (result?.meta !== undefined) payload.meta = result.meta

    if (config.responseType === 'blob') {
      return axiosResponse(config, new Blob([JSON.stringify(payload)], { type: 'application/json' }), {
        status,
      })
    }
    return axiosResponse(config, payload, { status })
  })()
}

export default demoAdapter
