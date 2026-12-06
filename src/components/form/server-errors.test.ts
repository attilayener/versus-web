import { describe, expect, it, vi } from 'vitest'
import { applyServerErrors } from '@/components/form/server-errors'
import { ApiError } from '@/lib/api'

type Form = { username: string; password: string }

describe('applyServerErrors', () => {
  it('puts validation messages on matching fields and returns no form message', () => {
    const setError = vi.fn()
    const error = new ApiError(422, 'Invalid', { username: ['Taken.', 'Other.'] })

    expect(applyServerErrors<Form>(error, setError, ['username', 'password'])).toBeNull()
    expect(setError).toHaveBeenCalledWith('username', { type: 'server', message: 'Taken.' })
  })

  it('returns the message when an error has no matching field', () => {
    const error = new ApiError(422, 'Something is off.', { remember: ['Bad.'] })

    expect(applyServerErrors<Form>(error, vi.fn(), ['username', 'password'])).toBe('Something is off.')
  })

  it('returns the message for non-validation API errors', () => {
    expect(applyServerErrors<Form>(new ApiError(409, 'You are already signed in.'), vi.fn(), [])).toBe(
      'You are already signed in.',
    )
  })

  it('returns a connection message for network failures', () => {
    expect(applyServerErrors<Form>(new TypeError('Failed to fetch'), vi.fn(), [])).toMatch(/can’t reach the server/)
  })

  it('does not blame the connection for unexpected errors', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(applyServerErrors<Form>(new SyntaxError('Unexpected token'), vi.fn(), [])).toBe(
      'Something went wrong. Try again.',
    )
  })
})
