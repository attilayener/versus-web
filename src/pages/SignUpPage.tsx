import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router'
import { z } from 'zod'
import { FormAlert } from '@/components/form/FormAlert'
import { applyServerErrors } from '@/components/form/server-errors'
import { TextField } from '@/components/form/TextField'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { displayNameSchema, newPasswordSchema, usernameSchema } from '@/lib/account-rules'
import { api, ApiError } from '@/lib/api'
import { currentUserKey, type User } from '@/lib/auth'

const signUpSchema = z
  .object({
    username: usernameSchema,
    display_name: displayNameSchema,
    password: newPasswordSchema,
    password_confirmation: z.string(),
  })
  .refine((values) => values.password === values.password_confirmation, {
    path: ['password_confirmation'],
    message: 'The passwords don’t match.',
  })

type SignUpValues = z.infer<typeof signUpSchema>

const FIELDS = ['username', 'display_name', 'password', 'password_confirmation'] as const

function formMessage(error: unknown, fallback: string | null): string | null {
  if (error instanceof ApiError && error.status === 429) {
    return error.retryAfter
      ? `Too many sign-up attempts. Try again in ${error.retryAfter} seconds.`
      : 'Too many sign-up attempts. Try again in a minute.'
  }
  return fallback
}

export function SignUpPage() {
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const [alert, setAlert] = useState<string | null>(null)

  const form = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { username: '', display_name: '', password: '', password_confirmation: '' },
  })
  const { errors } = form.formState

  const signUp = useMutation({
    mutationFn: (values: SignUpValues) => api<{ data: User }>('POST', '/api/register', values),
    // Storing the new user lets RequireGuest send the player on to ?next= or home.
    onSuccess: ({ data }) => queryClient.setQueryData(currentUserKey, data),
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        // Signed in elsewhere (another tab): refresh the user so RequireGuest moves on.
        void queryClient.invalidateQueries({ queryKey: currentUserKey })
        return
      }
      setAlert(formMessage(error, applyServerErrors(error, form.setError, FIELDS)))
    },
  })

  // Awaiting the mutation keeps formState.isSubmitting true for the whole request,
  // so a double tap or double Enter cannot send a second registration.
  const onSubmit = form.handleSubmit(async (values) => {
    setAlert(null)
    await signUp.mutateAsync(values).catch(() => undefined)
  })

  const next = searchParams.get('next')

  return (
    <AuthLayout
      title="Create your account"
      description="Pick a username your club will know you by."
      footer={
        <>
          Already have an account?{' '}
          <Link
            to={next ? `/sign-in?next=${encodeURIComponent(next)}` : '/sign-in'}
            className="font-medium text-court underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        <FormAlert message={alert} />
        <FieldGroup className="gap-5">
          <TextField
            label="Username"
            hint="3–20 letters, numbers or underscores. You'll sign in with this."
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            error={errors.username}
            {...form.register('username')}
          />
          <TextField
            label="Display name"
            hint="Shown to your club on the queue and leaderboards."
            autoComplete="nickname"
            error={errors.display_name}
            {...form.register('display_name')}
          />
          <TextField
            label="Password"
            type="password"
            hint="At least 8 characters."
            autoComplete="new-password"
            error={errors.password}
            {...form.register('password')}
          />
          <TextField
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            error={errors.password_confirmation}
            {...form.register('password_confirmation')}
          />
        </FieldGroup>
        <Button type="submit" size="lg" className="h-11 text-base" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting && <Spinner />}
          Create account
        </Button>
      </form>
    </AuthLayout>
  )
}
