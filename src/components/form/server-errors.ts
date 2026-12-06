import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError } from '@/lib/api'

/**
 * Copy Laravel validation errors onto matching form fields.
 * Returns the message to show above the form when the error is not tied to a known field.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): string | null {
  if (error instanceof TypeError) {
    // fetch rejects with a TypeError when the network or server is unreachable.
    return 'Versus can’t reach the server. Check your connection and try again.'
  }

  if (!(error instanceof ApiError)) {
    console.error(error)
    return 'Something went wrong. Try again.'
  }

  if (!error.isValidation) {
    return error.message
  }

  let unmatched = false
  for (const [field, messages] of Object.entries(error.errors)) {
    if ((fields as readonly string[]).includes(field)) {
      setError(field as Path<T>, { type: 'server', message: messages[0] })
    } else {
      unmatched = true
    }
  }

  return unmatched || Object.keys(error.errors).length === 0 ? error.message : null
}
