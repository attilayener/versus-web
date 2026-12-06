import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { currentUserKey, type User } from '@/lib/auth'
import { jsonResponse, mockFetch, renderApp } from '@/test/utils'

const flaggedPlayer = {
  id: 3,
  username: 'dropshot',
  display_name: 'Drop Shot',
  must_change_password: true,
  created_at: null,
}

type Payload = { current_password: string; password: string; password_confirmation: string }

function mockApi(change: (body: Payload) => Response) {
  const submitted: Payload[] = []
  mockFetch((url, init) => {
    if (url === '/api/user') {
      return jsonResponse({ data: flaggedPlayer })
    }
    if (url === '/sanctum/csrf-cookie') {
      document.cookie = 'XSRF-TOKEN=t; path=/'
      return new Response(null, { status: 204 })
    }
    if (url === '/api/me/password') {
      const body = JSON.parse(String(init.body)) as Payload
      submitted.push(body)
      return change(body)
    }
    throw new Error(`Unexpected request: ${url}`)
  })
  return { submitted }
}

async function fill({
  current = 'temp-pass',
  password = 'new-secret',
  confirmation = 'new-secret',
}: { current?: string; password?: string; confirmation?: string } = {}) {
  const user = userEvent.setup()
  await screen.findByRole('heading', { name: 'Choose a new password' })
  if (current) await user.type(screen.getByLabelText('Current password'), current)
  if (password) await user.type(screen.getByLabelText('New password'), password)
  if (confirmation) await user.type(screen.getByLabelText('Confirm new password'), confirmation)
  await user.click(screen.getByRole('button', { name: 'Change password' }))
  return user
}

describe('ChangePasswordPage', () => {
  it('changes the temporary password and carries on into the app', async () => {
    const { submitted } = mockApi(() => new Response(null, { status: 204 }))
    const { router } = renderApp('/')

    expect(await screen.findByRole('heading', { name: 'Choose a new password' })).toBeInTheDocument()
    await fill()

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(await screen.findByRole('heading', { name: 'Hi, Drop Shot' })).toBeInTheDocument()
    expect(submitted).toEqual([
      { current_password: 'temp-pass', password: 'new-secret', password_confirmation: 'new-secret' },
    ])
  })

  it('releases the app by clearing the flag in the cached user', async () => {
    mockApi(() => new Response(null, { status: 204 }))
    const { queryClient } = renderApp('/')

    await fill()

    await waitFor(() =>
      expect(queryClient.getQueryData<User>(currentUserKey)?.must_change_password).toBe(false),
    )
  })

  it('sends the new password as PUT /api/me/password', async () => {
    const methods: string[] = []
    mockFetch((url, init) => {
      if (url === '/api/user') return jsonResponse({ data: flaggedPlayer })
      if (url === '/sanctum/csrf-cookie') {
        document.cookie = 'XSRF-TOKEN=t; path=/'
        return new Response(null, { status: 204 })
      }
      methods.push(`${init.method} ${url}`)
      return new Response(null, { status: 204 })
    })
    renderApp('/')

    await fill()

    await waitFor(() => expect(methods).toEqual(['PUT /api/me/password']))
  })

  it('asks for the current password before sending anything', async () => {
    const { submitted } = mockApi(() => new Response(null, { status: 204 }))
    renderApp('/')

    await fill({ current: '' })

    expect(await screen.findByText('Enter your current password.')).toBeInTheDocument()
    expect(submitted).toHaveLength(0)
  })

  it('refuses a new password that matches the current one', async () => {
    const { submitted } = mockApi(() => new Response(null, { status: 204 }))
    renderApp('/')

    await fill({ password: 'temp-pass', confirmation: 'temp-pass' })

    expect(await screen.findByText('Choose a password you are not already using.')).toBeInTheDocument()
    expect(submitted).toHaveLength(0)
  })

  it('refuses a confirmation that does not match', async () => {
    const { submitted } = mockApi(() => new Response(null, { status: 204 }))
    renderApp('/')

    await fill({ confirmation: 'something-else' })

    expect(await screen.findByText('The passwords don’t match.')).toBeInTheDocument()
    expect(submitted).toHaveLength(0)
  })

  it('shows server validation errors on the matching fields', async () => {
    mockApi(() =>
      jsonResponse(
        {
          message: 'The given data was invalid.',
          errors: { current_password: ['Your current password is incorrect.'] },
        },
        422,
      ),
    )
    renderApp('/')

    await fill()

    expect(
      await screen.findByText('Your current password is incorrect.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Choose a new password' })).toBeInTheDocument()
  })

  it('explains a throttled attempt without sending a second request', async () => {
    let attempts = 0
    mockApi(() => {
      attempts += 1
      return jsonResponse({ message: 'Too many password updates.', retry_after: 30 }, 429)
    })
    renderApp('/')

    await fill()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Too many attempts. Try again in 30 seconds.',
    )
    expect(attempts).toBe(1)
  })
})