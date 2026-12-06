import { CircleAlert } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'

/** Form-level error shown above the fields (server unreachable, lockout, etc.). */
export function FormAlert({ message }: { message: string | null }) {
  if (!message) {
    return null
  }

  return (
    <Alert variant="destructive" role="alert">
      <CircleAlert />
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  )
}
