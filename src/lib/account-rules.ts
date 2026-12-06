import { z } from 'zod'

/** Client-side copies of the API's account rules (versus-api RegisterRequest). */
export const USERNAME_MIN = 3
export const USERNAME_MAX = 20
export const DISPLAY_NAME_MAX = 50
export const PASSWORD_MIN = 8
/** Bcrypt only hashes the first 72 bytes, so the API rejects longer passwords. */
export const PASSWORD_MAX_BYTES = 72

export const usernameSchema = z
  .string()
  .trim()
  .min(USERNAME_MIN, `Use at least ${USERNAME_MIN} characters.`)
  .max(USERNAME_MAX, `Use at most ${USERNAME_MAX} characters.`)
  .regex(/^[A-Za-z0-9_]+$/, 'Use only letters, numbers and underscores.')

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, 'Enter the name your club will see.')
  .max(DISPLAY_NAME_MAX, `Use at most ${DISPLAY_NAME_MAX} characters.`)

export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`)
  .refine(
    (value) => new TextEncoder().encode(value).length <= PASSWORD_MAX_BYTES,
    'This password is too long. Use up to 72 characters; emoji and accented letters count as more than one.',
  )
