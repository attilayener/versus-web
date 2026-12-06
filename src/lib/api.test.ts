import { describe, expect, it } from 'vitest'
import { api, ApiError } from '@/lib/api'
import { jsonResponse, mockFetch } from '@/test/utils'

describe('api', () => {
  it('sends GET requests with cookies and JSON accept header, without fetching a CSRF cookie', async () => {
    const fetchMock = mockFetch(() => jsonResponse({ data: { id: 1 } }))

    await expect(api('GET', '/api/user')).resolves.toEqual({ data: { id: 1 } })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/user')
    expect(init).toMatchObject({ method: 'GET', credentials: 'include' })
    expect((init!.headers as Record<string, string>).Accept).toBe('application/json')
  })

  it('fetches the CSRF cookie before the first state-changing request', async () => {
    const calls: string[] = []
    const fetchMock = mockFetch((url) => {
      calls.push(url)
      if (url === '/sanctum/csrf-cookie') {
        document.cookie = 'XSRF-TOKEN=token%3D123; path=/'
        return new Response(null, { status: 204 })
      }
      return jsonResponse({ data: { id: 1 } }, 201)
    })

    await api('POST', '/api/register', { username: 'ace' })

    expect(calls).toEqual(['/sanctum/csrf-cookie', '/api/register'])
    const init = fetchMock.mock.calls[1][1]
    expect((init!.headers as Record<string, string>)['X-XSRF-TOKEN']).toBe('token=123')
    expect(init?.body).toBe(JSON.stringify({ username: 'ace' }))
  })

  it('reuses an existing XSRF-TOKEN cookie', async () => {
    document.cookie = 'XSRF-TOKEN=existing; path=/'
    const fetchMock = mockFetch(() => new Response(null, { status: 204 }))

    await expect(api('POST', '/api/logout')).resolves.toBeUndefined()

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('refreshes the CSRF cookie and retries once after a 419', async () => {
    document.cookie = 'XSRF-TOKEN=stale; path=/'
    const calls: string[] = []
    let attempts = 0
    mockFetch((url) => {
      calls.push(url)
      if (url === '/sanctum/csrf-cookie') {
        document.cookie = 'XSRF-TOKEN=fresh; path=/'
        return new Response(null, { status: 204 })
      }
      attempts += 1
      return attempts === 1 ? jsonResponse({ message: 'CSRF token mismatch.' }, 419) : jsonResponse({ ok: true })
    })

    await expect(api('POST', '/api/login', {})).resolves.toEqual({ ok: true })
    expect(calls).toEqual(['/api/login', '/sanctum/csrf-cookie', '/api/login'])
  })

  it('throws ApiError with validation errors on 422', async () => {
    document.cookie = 'XSRF-TOKEN=t; path=/'
    mockFetch(() =>
      jsonResponse({ message: 'The username has already been taken.', errors: { username: ['That username is already taken.'] } }, 422),
    )

    const error = await api('POST', '/api/register', {}).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 422, isValidation: true, errors: { username: ['That username is already taken.'] } })
  })

  it('reads retry_after from lockout responses', async () => {
    document.cookie = 'XSRF-TOKEN=t; path=/'
    mockFetch(() => jsonResponse({ message: 'Too many login attempts.', retry_after: 42 }, 429, { 'Retry-After': '42' }))

    const error = (await api('POST', '/api/login', {}).catch((e: unknown) => e)) as ApiError

    expect(error.status).toBe(429)
    expect(error.retryAfter).toBe(42)
  })

  it('stops with a clear error when the CSRF cookie cannot be obtained', async () => {
    const fetchMock = mockFetch(() => new Response(null, { status: 204 }))

    await expect(api('POST', '/api/login', {})).rejects.toMatchObject({ status: 419 })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('treats a successful empty body as no content', async () => {
    document.cookie = 'XSRF-TOKEN=t; path=/'
    mockFetch(() => new Response('', { status: 200 }))

    await expect(api('POST', '/api/logout')).resolves.toBeUndefined()
  })

  it('falls back to a readable message when the error body is not JSON', async () => {
    mockFetch(() => new Response('<html>Bad gateway</html>', { status: 502, statusText: 'Bad Gateway' }))

    await expect(api('GET', '/api/user')).rejects.toMatchObject({ status: 502, message: 'Bad Gateway' })
  })
})
