import { Link } from 'react-router'
import { AuthLayout } from '@/components/layout/AuthLayout'

/** Placeholder until the sign-in form lands (versus-web#3). */
export function SignInPage() {
  return (
    <AuthLayout
      title="Sign in"
      description="Use your Versus username and password."
      footer={
        <>
          New to Versus?{' '}
          <Link to="/sign-up" className="font-medium text-court underline-offset-4 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <p className="text-sm text-muted-foreground">Sign-in is on its way.</p>
    </AuthLayout>
  )
}
