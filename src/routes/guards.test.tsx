import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { currentUserKey } from '@/lib/auth'
import { safeNextPath } from '@/lib/redirect'
import { jsonResponse, mockFetch, renderApp } from '@/test/utils'

const user = { id: 1, username: 'shuttle_ace', display_name: 'Shuttle Ace', must_change_password: false, created_at: null }
const flaggedUser = { ...user, must_change_password: true }

describe('route guards', () => {
  it('sends signed-out visitors to sign in, remembering where they were going', async () => {
    mockFetch(() => jsonResponse({ message: 'Unauthenticated.' }, 401))

    const { router } = renderApp('/clubs/7?tab=members')

    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'))
    expect(router.state.location.search).toBe(`?next=${encodeURIComponent('/clubs/7?tab=members')}`)
  })

  it('sends signed-out visitors from home to plain sign in', async () => {
    mockFetch(() => jsonResponse({ message: 'Unauthenticated.' }, 401))

    const { router } = renderApp('/')

    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'))
    expect(router.state.location.search).toBe('')
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('shows the app to signed-in users', async () => {
    mockFetch(() => jsonResponse({ data: user }))

    renderApp('/')

    expect(await screen.findByRole('heading', { name: 'Hi, Shuttle Ace' })).toBeInTheDocument()
  })

  it('sends players who must change their password to that screen', async () => {
    mockFetch(() => jsonResponse({ data: flaggedUser }))

    const { router } = renderApp('/')

    await waitFor(() => expect(router.state.location.pathname).toBe('/change-password'))
    expect(await screen.findByRole('heading', { name: 'Choose a new password' })).toBeInTheDocument()
  })

  it('holds players on the change-password screen wherever they were going', async () => {
    mockFetch(() => jsonResponse({ data: flaggedUser }))

    const { router } = renderApp('/clubs/7?tab=members')

    await waitFor(() => expect(router.state.location.pathname).toBe('/change-password'))
  })

  it('keeps sign out reachable while a password change is required', async () => {
    mockFetch(() => jsonResponse({ data: flaggedUser }))

    renderApp('/change-password')

    expect(await screen.findByRole('heading', { name: 'Choose a new password' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Account menu for Shuttle Ace' })).toBeInTheDocument()
  })

  it('sends signed-in users away from sign in to their next page', async () => {
    mockFetch(() => jsonResponse({ data: user }))

    const { router } = renderApp('/sign-in?next=%2Fnowhere%3Ftab%3D1%23queue')

    await waitFor(() => expect(router.state.location.pathname).toBe('/nowhere'))
    expect(router.state.location.search).toBe('?tab=1')
    expect(router.state.location.hash).toBe('#queue')
  })

  it('keeps the #fragment of the page a signed-out visitor wanted', async () => {
    mockFetch(() => jsonResponse({ message: 'Unauthenticated.' }, 401))

    const { router } = renderApp('/clubs/7#queue')

    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'))
    expect(router.state.location.search).toBe(`?next=${encodeURIComponent('/clubs/7#queue')}`)
  })

  it('keeps showing the app when a background refresh of the user fails', async () => {
    let call = 0
    mockFetch(() => (++call === 1 ? jsonResponse({ data: user }) : jsonResponse({ message: 'Server Error' }, 500)))

    const { queryClient } = renderApp('/')
    expect(await screen.findByRole('heading', { name: 'Hi, Shuttle Ace' })).toBeInTheDocument()

    await queryClient.refetchQueries({ queryKey: currentUserKey })
    await waitFor(() => expect(queryClient.getQueryState(currentUserKey)?.status).toBe('error'))
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(screen.getByRole('heading', { name: 'Hi, Shuttle Ace' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })

  it('shows not found inside the app for unknown pages', async () => {
    mockFetch(() => jsonResponse({ data: user }))

    renderApp('/nowhere')

    expect(await screen.findByRole('heading', { name: 'Out of bounds' })).toBeInTheDocument()
  })

  it('shows a retry screen when the server cannot be reached', async () => {
    mockFetch(() => jsonResponse({ message: 'Server Error' }, 500))

    renderApp('/')

    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('only accepts in-app redirect targets', () => {
    expect(safeNextPath('/clubs/1')).toBe('/clubs/1')
    expect(safeNextPath('/clubs/1?tab=a#queue')).toBe('/clubs/1?tab=a#queue')
    expect(safeNextPath('//evil.example')).toBe('/')
    expect(safeNextPath('/\\evil.example')).toBe('/')
    expect(safeNextPath('/\t/evil.example')).toBe('/')
    expect(safeNextPath('https://evil.example')).toBe('/')
    expect(safeNextPath('javascript:alert(1)')).toBe('/')
    expect(safeNextPath(null)).toBe('/')
  })
})
