import { useId, type ComponentProps, type ReactNode } from 'react'
import type { FieldError as HookFieldError } from 'react-hook-form'
import { PasswordInput } from '@/components/form/PasswordInput'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

type TextFieldProps = Omit<ComponentProps<'input'>, 'id'> & {
  label: string
  hint?: ReactNode
  error?: HookFieldError
}

/** Labelled input with an optional hint and its validation error, wired up for screen readers. */
export function TextField({ label, hint, error, type, className, ...inputProps }: TextFieldProps) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const showHint = Boolean(hint) && !error
  const describedBy = (showHint ? hintId : error ? errorId : undefined)
  const InputComponent = type === 'password' ? PasswordInput : Input

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <InputComponent
        {...inputProps}
        id={id}
        type={type === 'password' ? undefined : type}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn('h-11 text-base', className)}
      />
      {showHint && <FieldDescription id={hintId}>{hint}</FieldDescription>}
      {error && <FieldError id={errorId}>{error.message}</FieldError>}
    </Field>
  )
}
