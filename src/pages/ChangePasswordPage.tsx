import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { z } from 'zod'
import { FormAlert } from '@/components/form/FormAlert'
import { applyServerErrors } from '@/components/form/server-errors'
import { TextField } from '@/components/form/TextField'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { newPasswordSchema } from '@/lib/account-rules'
import { api, ApiError } from '@/lib/api'
import { currentUserKey, type User } from '@/lib/auth'

const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, 'Enter your current password.'),
    password: newPasswordSchema,
    password_confirmation: z.string(),
  })
  .refine((values) => values.password !== values.current_password, {
    path: ['password'],
    // Same wording the API uses when the new password matches the current one.
    message: 'Choose a password you are not already using.',
  })
  .refine((values) => values.password === values.password_confirmation, {
    path: ['password_confirmation'],
    message: 'The passwords don’t match.',
  })

type ChangePasswordValues = z.infer<typeof changePasswordSchema>

const FIELDS = ['current_password', 'password', 'password_confirmation'] as const

/** Forced password change for players signed in with a temporary password. */
export function ChangePasswordPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [alert, setAlert] = useState<string | null>(null)

  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current_password: '', password: '', password_confirmation: '' },
  })
  const { errors } = form.formState

  const changePassword = useMutation({
    mutationFn: (values: ChangePasswordValues) => api<void>('PUT', '/api/me/password', values),
    onSuccess: () => {
      // The API clears the flag with the password; the guard lets go as soon as the cache agrees.
      queryClient.setQueryData<User>(currentUserKey, (previous) =>
        previous ? { ...previous, must_change_password: false } : previous,
      )
      navigate('/', { replace: true })
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 429) {
        setAlert(
          error.retryAfter
            ? `Too many attempts. Try again in ${error.retryAfter} seconds.`
            : 'Too many attempts. Try again in a minute.',
        )
        return
      }
      setAlert(applyServerErrors(error, form.setError, FIELDS))
    },
  })

  // Awaiting the mutation keeps formState.isSubmitting true for the whole request (no double submits).
  const onSubmit = form.handleSubmit(async (values) => {
    setAlert(null)
    await changePassword.mutateAsync(values).catch(() => undefined)
  })

  return (
    <section className="max-w-sm">
      <h1 className="text-3xl font-bold">Choose a new password</h1>
      <p className="mt-2 text-muted-foreground">
        Your password was set for you, so pick a new one before you carry on.
      </p>

      <form onSubmit={onSubmit} noValidate className="mt-8 flex flex-col gap-6">
        <FormAlert message={alert} />
        <FieldGroup className="gap-5">
          <TextField
            label="Current password"
            type="password"
            autoComplete="current-password"
            error={errors.current_password}
            {...form.register('current_password')}
          />
          <TextField
            label="New password"
            type="password"
            hint="At least 8 characters."
            autoComplete="new-password"
            error={errors.password}
            {...form.register('password')}
          />
          <TextField
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            error={errors.password_confirmation}
            {...form.register('password_confirmation')}
          />
        </FieldGroup>
        <Button type="submit" size="lg" className="h-11 text-base" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting && <Spinner />}
          Change password
        </Button>
      </form>
    </section>
  )
}