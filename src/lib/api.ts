/**
 * Thin fetch wrapper for the Laravel API.
 *
 * Auth is Sanctum's cookie-based SPA auth: every request sends cookies, and
 * state-changing requests carry the XSRF-TOKEN cookie back as X-XSRF-TOKEN.
 */

export type ValidationErrors = Record<string, string[]>

export class ApiError extends Error {
  readonly status: number
  readonly errors: ValidationErrors
  /** Seconds to wait before retrying, from Retry-After (rate limits and lockouts). */
  readonly retryAfter: number | null

  constructor(status: number, message: string, errors: ValidationErrors = {}, retryAfter: number | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
    this.retryAfter = retryAfter
  }

  get isValidation(): boolean {
    return this.status === 422
  }

  get isUnauthenticated(): boolean {
    return this.status === 401
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

const SAFE_METHODS: ReadonlySet<Method> = new Set(['GET'])
const CSRF_MISMATCH = 419

/** Base URL for API calls. Empty in development, where Vite proxies to Laravel. */
const baseUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

function readCookie(name: string): string | null {
  const match = document.cookie.split('; ').find((row) => row.startsWith(`${name}=`))
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null
}

/**
 * Ask Laravel for a fresh XSRF-TOKEN cookie. The cookie must be readable here,
 * so the API has to share this page's cookie domain (same origin via the dev
 * proxy, or a common parent domain via SESSION_DOMAIN in production).
 */
export async function fetchCsrfCookie(): Promise<void> {
  const response = await fetch(`${baseUrl}/sanctum/csrf-cookie`, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })

  if (!response.ok || !readCookie('XSRF-TOKEN')) {
    throw new ApiError(CSRF_MISMATCH, 'Your session could not be started. Reload the page and try again.')
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  let body: { message?: string; errors?: ValidationErrors; retry_after?: number } = {}
  try {
    body = await response.json()
  } catch {
    // Non-JSON error body (e.g. a proxy error page); fall back to the status text.
  }

  const retryHeader = Number(response.headers.get('Retry-After'))
  const retryAfter = body.retry_after ?? (Number.isFinite(retryHeader) && retryHeader > 0 ? retryHeader : null)
  const message = body.message || response.statusText || 'Something went wrong. Try again.'

  return new ApiError(response.status, message, body.errors ?? {}, retryAfter)
}

async function send(method: Method, path: string, body?: unknown): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  if (!SAFE_METHODS.has(method)) {
    const token = readCookie('XSRF-TOKEN')
    if (token) {
      headers['X-XSRF-TOKEN'] = token
    }
  }

  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

/**
 * Call the API and return the parsed JSON body (or undefined for 204).
 * Throws ApiError for any non-2xx response.
 */
export async function api<T>(method: Method, path: string, body?: unknown): Promise<T> {
  if (!SAFE_METHODS.has(method) && !readCookie('XSRF-TOKEN')) {
    await fetchCsrfCookie()
  }

  let response = await send(method, path, body)

  // The session (and its CSRF token) may have expired: refresh the token and retry once.
  if (response.status === CSRF_MISMATCH) {
    await fetchCsrfCookie()
    response = await send(method, path, body)
  }

  if (!response.ok) {
    throw await toApiError(response)
  }

  const text = response.status === 204 ? '' : await response.text()

  return (text ? JSON.parse(text) : undefined) as T
}
