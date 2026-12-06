import { Link } from 'react-router'
import { AuthLayout } from '@/components/layout/AuthLayout'

/** Placeholder until the sign-up form lands (versus-web#2). */
export function SignUpPage() {
  return (
    <AuthLayout
      title="Create your account"
      description="Pick a username your club will know you by."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/sign-in" className="font-medium text-court underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <p className="text-sm text-muted-foreground">Sign-up is on its way.</p>
    </AuthLayout>
  )
}
