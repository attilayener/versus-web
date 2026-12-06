import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { jsonResponse, mockFetch, renderApp } from '@/test/utils'

const player = { id: 3, username: 'dropshot', display_name: 'Drop Shot', must_change_password: false, created_at: null }

type Credentials = { username: string; password: string; remember: boolean }

function mockApi(login: (body: Credentials) => Response) {
  const submitted: Credentials[] = []
  mockFetch((url, init) => {
    if (url === '/api/user') {
      return jsonResponse({ message: 'Unauthenticated.' }, 401)
    }
    if (url === '/sanctum/csrf-cookie') {
      document.cookie = 'XSRF-TOKEN=t; path=/'
      return new Response(null, { status: 204 })
    }
    if (url === '/api/login') {
      const body = JSON.parse(String(init.body)) as Credentials
      submitted.push(body)
      return login(body)
    }
    throw new Error(`Unexpected request: ${url}`)
  })
  return { submitted }
}

async function signIn({ username = 'DropShot', password = 'secret-pass', remember = false } = {}) {
  const user = userEvent.setup({ advanceTimers: (ms) => (vi.isFakeTimers() ? vi.advanceTimersByTime(ms) : undefined) })
  await screen.findByRole('heading', { name: 'Sign in' })
  if (username) await user.type(screen.getByLabelText('Username'), username)
  if (password) await user.type(screen.getByLabelText('Password'), password)
  if (remember) await user.click(screen.getByRole('checkbox', { name: 'Keep me signed in' }))
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  return user
}

describe('SignInPage', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('signs the player in and goes home', async () => {
    const { submitted } = mockApi(() => jsonResponse({ data: player }))
    const { router } = renderApp('/sign-in')

    await signIn()

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(await screen.findByRole('heading', { name: 'Hi, Drop Shot' })).toBeInTheDocument()
    expect(submitted).toEqual([{ username: 'DropShot', password: 'secret-pass', remember: false }])
  })

  it('sends the keep-me-signed-in choice', async () => {
    const { submitted } = mockApi(() => jsonResponse({ data: player }))
    renderApp('/sign-in')

    await signIn({ remember: true })

    await waitFor(() => expect(submitted[0]?.remember).toBe(true))
  })

  it('returns to the page the player wanted', async () => {
    mockApi(() => jsonResponse({ data: player }))
    const { router } = renderApp('/sign-in?next=%2Fnowhere')

    await signIn()

    await waitFor(() => expect(router.state.location.pathname).toBe('/nowhere'))
  })

  it('asks for both fields before sending', async () => {
    const { submitted } = mockApi(() => jsonResponse({ data: player }))
    renderApp('/sign-in')

    await signIn({ username: '', password: '' })

    expect(await screen.findByText('Enter your username.')).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
    expect(submitted).toHaveLength(0)
  })

  it('explains wrong credentials without saying which part was wrong', async () => {
    mockApi(() =>
      jsonResponse(
        { message: 'These credentials do not match our records.', errors: { username: ['These credentials do not match our records.'] } },
        422,
      ),
    )
    renderApp('/sign-in')

    await signIn({ password: 'wrong-pass' })

    expect(await screen.findByRole('alert')).toHaveTextContent('That username and password don’t match.')
    expect(screen.getByLabelText('Password')).toHaveValue('')
  })

  it('counts down a lockout and blocks sign-in until it ends', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    mockApi(() => jsonResponse({ message: 'Too many login attempts.', retry_after: 3 }, 429, { 'Retry-After': '3' }))
    renderApp('/sign-in')

    await signIn()

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts. Try again in 3 seconds.')
    expect(screen.getByRole('button', { name: 'Try again in 3s' })).toBeDisabled()
    expect(screen.getByLabelText('Password')).toHaveValue('')

    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    // The alert stays the same (announced once); only the button counts down.
    expect(screen.getByRole('alert')).toHaveTextContent('Too many attempts. Try again in 3 seconds.')
    expect(screen.getByRole('button', { name: 'Try again in 2s' })).toBeDisabled()

    await act(async () => {
      vi.advanceTimersByTime(2000)
    })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled()
  })

  it('only locks the username the server locked', async () => {
    mockApi(() => jsonResponse({ message: 'Too many login attempts.', retry_after: 60 }, 429))
    renderApp('/sign-in')

    const user = await signIn({ username: 'dropshott' })
    expect(await screen.findByRole('button', { name: 'Try again in 60s' })).toBeDisabled()

    await user.clear(screen.getByLabelText('Username'))
    await user.type(screen.getByLabelText('Username'), 'DropShot')
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled()

    await user.clear(screen.getByLabelText('Username'))
    await user.type(screen.getByLabelText('Username'), ' DROPSHOTT ')
    expect(screen.getByRole('button', { name: /Try again in/ })).toBeDisabled()
  })

  it('still explains a lockout when the server reports zero seconds left', async () => {
    mockApi(() => jsonResponse({ message: 'Too many login attempts.', retry_after: 0 }, 429))
    renderApp('/sign-in')

    await signIn()

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts. Try again in 1 second.')
  })

  it('moves on when the server says the player is already signed in', async () => {
    let signedIn = false
    mockFetch((url) => {
      if (url === '/api/user') {
        return signedIn ? jsonResponse({ data: player }) : jsonResponse({ message: 'Unauthenticated.' }, 401)
      }
      if (url === '/sanctum/csrf-cookie') {
        document.cookie = 'XSRF-TOKEN=t; path=/'
        return new Response(null, { status: 204 })
      }
      signedIn = true
      return jsonResponse({ message: 'You are already signed in.' }, 409)
    })
    const { router } = renderApp('/sign-in')

    await signIn()

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
  })

  it('keeps ?next= on the link to sign up', async () => {
    mockApi(() => jsonResponse({ data: player }))
    renderApp('/sign-in?next=%2Fclubs%2F7')

    expect(await screen.findByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/sign-up?next=%2Fclubs%2F7',
    )
  })
})

describe('signing out', () => {
  it('signs the player out from the account menu and returns to sign in', async () => {
    let signedIn = true
    const requests: string[] = []
    mockFetch((url, init) => {
      requests.push(`${init.method ?? 'GET'} ${url}`)
      if (url === '/api/user') {
        return signedIn ? jsonResponse({ data: player }) : jsonResponse({ message: 'Unauthenticated.' }, 401)
      }
      if (url === '/sanctum/csrf-cookie') {
        document.cookie = 'XSRF-TOKEN=t; path=/'
        return new Response(null, { status: 204 })
      }
      if (url === '/api/logout') {
        signedIn = false
        return new Response(null, { status: 204 })
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    const { router } = renderApp('/')
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Account menu for Drop Shot' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'))
    expect(router.state.location.search).toBe('')
    expect(requests).toContain('POST /api/logout')
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('does not send the next player to the previous player\'s page', async () => {
    let signedIn = true
    mockFetch((url) => {
      if (url === '/api/user') {
        return signedIn ? jsonResponse({ data: player }) : jsonResponse({ message: 'Unauthenticated.' }, 401)
      }
      if (url === '/sanctum/csrf-cookie') {
        document.cookie = 'XSRF-TOKEN=t; path=/'
        return new Response(null, { status: 204 })
      }
      signedIn = false
      return new Response(null, { status: 204 })
    })
    const { router } = renderApp('/nowhere')
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Account menu for Drop Shot' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }))

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(router.state.location.pathname).toBe('/sign-in')
    expect(router.state.location.search).toBe('')
  })

  it('clears every cached query and request, including the sign-in password', async () => {
    let signedIn = true
    mockFetch((url) => {
      if (url === '/api/user') {
        return signedIn ? jsonResponse({ data: player }) : jsonResponse({ message: 'Unauthenticated.' }, 401)
      }
      if (url === '/sanctum/csrf-cookie') {
        document.cookie = 'XSRF-TOKEN=t; path=/'
        return new Response(null, { status: 204 })
      }
      signedIn = false
      return new Response(null, { status: 204 })
    })
    const { queryClient } = renderApp('/')
    queryClient.getMutationCache().build(queryClient, { mutationKey: ['sign-in'] })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Account menu for Drop Shot' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }))

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0)
  })

  it('lets a player sign straight back in after signing out', async () => {
    let signedIn = true
    mockFetch((url) => {
      if (url === '/api/user') {
        return signedIn ? jsonResponse({ data: player }) : jsonResponse({ message: 'Unauthenticated.' }, 401)
      }
      if (url === '/sanctum/csrf-cookie') {
        document.cookie = 'XSRF-TOKEN=t; path=/'
        return new Response(null, { status: 204 })
      }
      if (url === '/api/logout') {
        signedIn = false
        return new Response(null, { status: 204 })
      }
      signedIn = true
      return jsonResponse({ data: player })
    })
    const { router } = renderApp('/')
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Account menu for Drop Shot' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
    await signIn()

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(await screen.findByRole('heading', { name: 'Hi, Drop Shot' })).toBeInTheDocument()
  })

  it('treats an expired session as already signed out', async () => {
    mockFetch((url) => {
      if (url === '/api/user') {
        return jsonResponse({ data: player })
      }
      if (url === '/sanctum/csrf-cookie') {
        document.cookie = 'XSRF-TOKEN=t; path=/'
        return new Response(null, { status: 204 })
      }
      return jsonResponse({ message: 'Unauthenticated.' }, 401)
    })
    const { router } = renderApp('/')
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Account menu for Drop Shot' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'))
  })
})
