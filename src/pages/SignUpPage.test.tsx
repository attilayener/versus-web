import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { jsonResponse, mockFetch, renderApp } from '@/test/utils'

const newUser = { id: 7, username: 'shuttle_ace', display_name: 'Shuttle Ace', must_change_password: false, created_at: null }

type Registration = { username: string; display_name: string; password: string; password_confirmation: string }

/** Signed out until registration succeeds; records what was submitted. */
function mockApi(register: (body: Registration) => Response) {
  const submitted: Registration[] = []
  const fetchMock = mockFetch((url, init) => {
    if (url === '/api/user') {
      return jsonResponse({ message: 'Unauthenticated.' }, 401)
    }
    if (url === '/sanctum/csrf-cookie') {
      document.cookie = 'XSRF-TOKEN=t; path=/'
      return new Response(null, { status: 204 })
    }
    if (url === '/api/register') {
      const body = JSON.parse(String(init.body)) as Registration
      submitted.push(body)
      return register(body)
    }
    throw new Error(`Unexpected request: ${url}`)
  })
  return { submitted, fetchMock }
}

async function fillForm(values: Partial<Registration> = {}) {
  const user = userEvent.setup()
  const v = { username: 'Shuttle_Ace', display_name: 'Shuttle Ace', password: 'secret-pass', password_confirmation: 'secret-pass', ...values }
  await screen.findByRole('heading', { name: 'Create your account' })
  if (v.username) await user.type(screen.getByLabelText('Username'), v.username)
  if (v.display_name) await user.type(screen.getByLabelText('Display name'), v.display_name)
  if (v.password) await user.type(screen.getByLabelText('Password'), v.password)
  if (v.password_confirmation) await user.type(screen.getByLabelText('Confirm password'), v.password_confirmation)
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  return user
}

describe('SignUpPage', () => {
  it('creates the account, signs the player in and goes home', async () => {
    const { submitted } = mockApi(() => jsonResponse({ data: newUser }, 201))
    const { router } = renderApp('/sign-up')

    await fillForm()

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(await screen.findByRole('heading', { name: 'Hi, Shuttle Ace' })).toBeInTheDocument()
    expect(submitted).toEqual([
      { username: 'Shuttle_Ace', display_name: 'Shuttle Ace', password: 'secret-pass', password_confirmation: 'secret-pass' },
    ])
  })

  it('returns to the page the visitor wanted after signing up', async () => {
    mockApi(() => jsonResponse({ data: newUser }, 201))
    const { router } = renderApp('/sign-up?next=%2Fnowhere')

    await fillForm()

    await waitFor(() => expect(router.state.location.pathname).toBe('/nowhere'))
  })

  it('checks the rules before sending anything', async () => {
    const { submitted } = mockApi(() => jsonResponse({ data: newUser }, 201))
    renderApp('/sign-up')

    await fillForm({ username: 'a!', display_name: '', password: 'short', password_confirmation: 'shorter' })

    expect(await screen.findByText('Use at least 3 characters.')).toBeInTheDocument()
    expect(screen.getByText('Enter the name your club will see.')).toBeInTheDocument()
    expect(screen.getByText('Use at least 8 characters.')).toBeInTheDocument()
    expect(screen.getByText('The passwords don’t match.')).toBeInTheDocument()
    expect(screen.getByLabelText('Username')).toHaveAttribute('aria-invalid', 'true')
    expect(submitted).toHaveLength(0)
  })

  it('rejects characters the API does not allow in usernames', async () => {
    mockApi(() => jsonResponse({ data: newUser }, 201))
    renderApp('/sign-up')

    await fillForm({ username: 'shuttle-ace' })

    expect(await screen.findByText('Use only letters, numbers and underscores.')).toBeInTheDocument()
  })

  it('shows server validation errors on the matching field', async () => {
    mockApi(() =>
      jsonResponse({ message: 'That username is already taken.', errors: { username: ['That username is already taken.'] } }, 422),
    )
    renderApp('/sign-up')

    await fillForm()

    expect(await screen.findByText('That username is already taken.')).toBeInTheDocument()
    expect(screen.getByLabelText('Username')).toHaveAttribute('aria-invalid', 'true')
  })

  it('shows a form message when sign-ups are rate limited', async () => {
    mockApi(() => jsonResponse({ message: 'Too Many Attempts.' }, 429, { 'Retry-After': '30' }))
    renderApp('/sign-up')

    await fillForm()

    expect(await screen.findByText('Too many sign-up attempts. Try again in 30 seconds.')).toBeInTheDocument()
  })

  it('moves on when the server says the visitor is already signed in', async () => {
    let signedIn = false
    mockFetch((url) => {
      if (url === '/api/user') {
        return signedIn ? jsonResponse({ data: newUser }) : jsonResponse({ message: 'Unauthenticated.' }, 401)
      }
      if (url === '/sanctum/csrf-cookie') {
        document.cookie = 'XSRF-TOKEN=t; path=/'
        return new Response(null, { status: 204 })
      }
      signedIn = true
      return jsonResponse({ message: 'You are already signed in.' }, 409)
    })
    const { router } = renderApp('/sign-up')

    await fillForm()

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
  })

  it('sends one request when the form is submitted twice quickly', async () => {
    const { submitted } = mockApi(() => jsonResponse({ data: newUser }, 201))
    renderApp('/sign-up')
    const user = await fillForm()

    await user.keyboard('{Enter}')

    await waitFor(() => expect(submitted).toHaveLength(1))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(submitted).toHaveLength(1)
  })

  it('describes an invalid field by its error only', async () => {
    mockApi(() => jsonResponse({ data: newUser }, 201))
    renderApp('/sign-up')

    await fillForm({ username: 'a!' })

    const username = screen.getByLabelText('Username')
    await waitFor(() => expect(username).toHaveAttribute('aria-invalid', 'true'))
    const ids = (username.getAttribute('aria-describedby') ?? '').split(' ')
    expect(ids).toHaveLength(1)
    expect(document.getElementById(ids[0])).toHaveTextContent('Use at least 3 characters.')
  })

  it('lets the player check their password', async () => {
    mockApi(() => jsonResponse({ data: newUser }, 201))
    renderApp('/sign-up')
    const user = userEvent.setup()

    const password = await screen.findByLabelText('Password')
    expect(password).toHaveAttribute('type', 'password')
    await user.click(screen.getAllByRole('button', { name: 'Show password' })[0])
    expect(password).toHaveAttribute('type', 'text')
  })

  it('uses the right input hints for phones and password managers', async () => {
    mockApi(() => jsonResponse({ data: newUser }, 201))
    renderApp('/sign-up')

    const username = await screen.findByLabelText('Username')
    expect(username).toHaveAttribute('autocomplete', 'username')
    expect(username).toHaveAttribute('autocapitalize', 'none')
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'new-password')
    expect(screen.getByLabelText('Confirm password')).toHaveAttribute('autocomplete', 'new-password')
  })
})
