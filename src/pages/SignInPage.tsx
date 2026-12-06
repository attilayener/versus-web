import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router'
import { z } from 'zod'
import { FormAlert } from '@/components/form/FormAlert'
import { applyServerErrors } from '@/components/form/server-errors'
import { TextField } from '@/components/form/TextField'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { useCountdown } from '@/hooks/useCountdown'
import { api, ApiError } from '@/lib/api'
import { currentUserKey, type User } from '@/lib/auth'

const signInSchema = z.object({
  username: z.string().trim().min(1, 'Enter your username.'),
  password: z.string().min(1, 'Enter your password.'),
  remember: z.boolean(),
})

type SignInValues = z.infer<typeof signInSchema>

const WRONG_CREDENTIALS = 'That username and password don’t match.'

/** Usernames are case-insensitive and trimmed by the API. */
function normalizeUsername(value: string | undefined): string {
  return (value ?? '').trim().toLowerCase()
}

export function SignInPage() {
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const rememberId = useId()
  const [alert, setAlert] = useState<string | null>(null)
  const [lockoutSeconds, startLockout] = useCountdown()
  // The API locks a username (from this IP), so only that username is blocked here.
  const [lockout, setLockout] = useState<{ username: string; seconds: number } | null>(null)

  const form = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { username: '', password: '', remember: false },
  })
  const { errors, isSubmitting } = form.formState
  const typedUsername = normalizeUsername(useWatch({ control: form.control, name: 'username' }))
  const lockedOut = lockout !== null && lockoutSeconds > 0 && lockout.username === typedUsername

  const signIn = useMutation({
    mutationFn: (values: SignInValues) => api<{ data: User }>('POST', '/api/login', values),
    // Storing the user lets RequireGuest send the player on to ?next= or home.
    onSuccess: ({ data }) => queryClient.setQueryData(currentUserKey, data),
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        // Signed in elsewhere (another tab): refresh the user so RequireGuest moves on.
        void queryClient.invalidateQueries({ queryKey: currentUserKey })
        return
      }
      if (error instanceof ApiError && error.status === 429) {
        const seconds = Math.max(1, error.retryAfter ?? 60)
        form.resetField('password')
        setLockout({ username: normalizeUsername(form.getValues('username')), seconds })
        startLockout(seconds)
        return
      }
      if (error instanceof ApiError && error.isValidation) {
        form.resetField('password')
        form.setFocus('password')
        setAlert(WRONG_CREDENTIALS)
        return
      }
      setAlert(applyServerErrors(error, form.setError, []))
    },
  })

  // Awaiting the mutation keeps isSubmitting true for the whole request (no double submits).
  const onSubmit = form.handleSubmit(async (values) => {
    setAlert(null)
    await signIn.mutateAsync(values).catch(() => undefined)
  })

  const next = searchParams.get('next')
  // Fixed text so screen readers announce the lockout once; the button shows the live countdown.
  const message = lockedOut
    ? `Too many attempts. Try again in ${lockout.seconds} ${lockout.seconds === 1 ? 'second' : 'seconds'}.`
    : alert

  return (
    <AuthLayout
      title="Sign in"
      description="Use your Versus username and password."
      footer={
        <>
          New to Versus?{' '}
          <Link
            to={next ? `/sign-up?next=${encodeURIComponent(next)}` : '/sign-up'}
            className="font-medium text-court underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        <FormAlert message={message} />
        <FieldGroup className="gap-5">
          <TextField
            label="Username"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            error={errors.username}
            {...form.register('username')}
          />
          <TextField
            label="Password"
            type="password"
            autoComplete="current-password"
            error={errors.password}
            {...form.register('password')}
          />
          <Controller
            control={form.control}
            name="remember"
            render={({ field }) => (
              <Field orientation="horizontal">
                <Checkbox
                  id={rememberId}
                  checked={field.value}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                  onBlur={field.onBlur}
                  ref={field.ref}
                />
                <FieldLabel htmlFor={rememberId} className="font-normal">
                  Keep me signed in
                </FieldLabel>
              </Field>
            )}
          />
        </FieldGroup>
        <Button type="submit" size="lg" className="h-11 text-base" disabled={isSubmitting || lockedOut}>
          {isSubmitting && <Spinner />}
          {lockedOut ? `Try again in ${lockoutSeconds}s` : 'Sign in'}
        </Button>
      </form>
    </AuthLayout>
  )
}
