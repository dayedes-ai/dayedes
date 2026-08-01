import axios from 'axios'

const RAW_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')
export const API_ORIGIN = RAW_BASE
export const API_BASE = `${RAW_BASE}/api`

const ACCESS_KEY = 'dyd_admin_at'
const REFRESH_KEY = 'dyd_admin_rt'

export const tokenStore = {
  get access() {
    try {
      return localStorage.getItem(ACCESS_KEY) || null
    } catch {
      return null
    }
  },
  get refresh() {
    try {
      return localStorage.getItem(REFRESH_KEY) || null
    } catch {
      return null
    }
  },
  set({ accessToken, refreshToken }) {
    try {
      if (accessToken) localStorage.setItem(ACCESS_KEY, accessToken)
      if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken)
    } catch {
      /* storage unavailable — tokens stay in-memory for this page load */
    }
  },
  clear() {
    try {
      localStorage.removeItem(ACCESS_KEY)
      localStorage.removeItem(REFRESH_KEY)
    } catch {
      /* ignore */
    }
  },
}

export class ApiError extends Error {
  constructor({ code, message, details, status }) {
    super(message || 'Something went wrong')
    this.name = 'ApiError'
    this.code = code || 'SERVER_ERROR'
    this.details = details || []
    this.status = status
  }

  /** `{ email: 'Invalid email' }` — handy for react-hook-form setError. */
  get fieldErrors() {
    const out = {}
    for (const d of this.details || []) if (d?.field) out[d.field] = d.message
    return out
  }
}

export const http = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  timeout: 45000,
})

/** Fired when the session can no longer be refreshed. */
export const AUTH_EXPIRED_EVENT = 'dyd:auth-expired'
function broadcastExpiry() {
  window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT))
}

http.interceptors.request.use((config) => {
  const token = tokenStore.access
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

let refreshPromise = null

async function runRefresh() {
  const refreshToken = tokenStore.refresh
  const res = await axios.post(
    `${API_BASE}/auth/refresh`,
    refreshToken ? { refreshToken } : {},
    { withCredentials: true },
  )
  const payload = res.data?.data || res.data
  if (!payload?.accessToken) throw new Error('No access token in refresh response')
  tokenStore.set(payload)
  return payload.accessToken
}

http.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config || {}
    const status = error.response?.status
    const isAuthRoute = String(original.url || '').includes('/auth/')
    if (status === 401 && !original._retried && !isAuthRoute) {
      original._retried = true
      try {
        if (!refreshPromise) {
          refreshPromise = runRefresh().finally(() => {
            refreshPromise = null
          })
        }
        const token = await refreshPromise
        original.headers = { ...(original.headers || {}), Authorization: `Bearer ${token}` }
        return http(original)
      } catch {
        tokenStore.clear()
        broadcastExpiry()
      }
    }
    return Promise.reject(error)
  },
)

function toApiError(error) {
  if (error instanceof ApiError) return error
  const body = error?.response?.data
  if (body?.error) return new ApiError({ ...body.error, status: error.response.status })
  if (error?.code === 'ERR_NETWORK') {
    return new ApiError({
      code: 'NETWORK_ERROR',
      message: 'Cannot reach the server. Check that the API is running.',
    })
  }
  return new ApiError({
    code: 'SERVER_ERROR',
    message: error?.message || 'Unexpected error',
    status: error?.response?.status,
  })
}

/** Unwraps the `{ success, data, meta }` envelope from the API contract. */
export async function request(config) {
  try {
    const res = await http(config)
    const body = res.data
    if (body && typeof body === 'object' && 'success' in body) {
      if (body.success === false) throw new ApiError({ ...body.error, status: res.status })
      return { data: body.data, meta: body.meta }
    }
    return { data: body, meta: undefined }
  } catch (error) {
    throw toApiError(error)
  }
}

export const api = {
  get: (url, params, config = {}) => request({ method: 'get', url, params, ...config }),
  post: (url, data, config = {}) => request({ method: 'post', url, data, ...config }),
  put: (url, data, config = {}) => request({ method: 'put', url, data, ...config }),
  patch: (url, data, config = {}) => request({ method: 'patch', url, data, ...config }),
  delete: (url, config = {}) => request({ method: 'delete', url, ...config }),
}

/** Download a binary/CSV endpoint through the authenticated client. */
export async function downloadFile(url, { params, filename } = {}) {
  try {
    const res = await http({ method: 'get', url, params, responseType: 'blob' })
    const disposition = res.headers?.['content-disposition'] || ''
    const match = /filename="?([^"]+)"?/.exec(disposition)
    const name = filename || match?.[1] || 'download.csv'
    const href = URL.createObjectURL(res.data)
    const a = document.createElement('a')
    a.href = href
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(href)
  } catch (error) {
    throw toApiError(error)
  }
}

/** Resolve a possibly-relative media path against the API origin. */
export function assetUrl(url) {
  if (!url) return ''
  if (/^(https?:)?\/\//.test(url) || url.startsWith('data:') || url.startsWith('blob:')) return url
  return `${API_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`
}
