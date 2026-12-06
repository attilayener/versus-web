import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router'
import { FullPageError, FullPageLoader } from '@/components/layout/FullPageStatus'
import { isSignedOutState, useCurrentUser } from '@/lib/auth'
import { safeNextPath } from '@/lib/redirect'

/** Renders child routes for signed-in users; sends everyone else to sign in. */
export function RequireAuth() {
  const { data: user, isPending, isError, refetch } = useCurrentUser()
  const location = useLocation()

  if (isPending) {
    return <FullPageLoader />
  }

  // A failed background refresh keeps the cached user; only block when there is none.
  if (isError && user === undefined) {
    return <FullPageError onRetry={() => void refetch()} />
  }

  if (!user) {
    const next = location.pathname + location.search + location.hash
    return <Navigate to={next === '/' ? '/sign-in' : `/sign-in?next=${encodeURIComponent(next)}`} replace />
  }

  return <Outlet />
}

/** Renders child routes for signed-out users; signed-in users go back where they came from. */
export function RequireGuest() {
  const { data: user, isPending, isError, refetch } = useCurrentUser()
  const [searchParams] = useSearchParams()
  const location = useLocation()

  // Mid sign-out the old user is still cached for a moment; wait instead of bouncing back.
  if (isPending || (user && isSignedOutState(location.state))) {
    return <FullPageLoader />
  }

  if (isError && user === undefined) {
    return <FullPageError onRetry={() => void refetch()} />
  }

  if (user) {
    return <Navigate to={safeNextPath(searchParams.get('next'))} replace />
  }

  return <Outlet />
}

/**
 * Holds a player the API flagged (`must_change_password`) on the change-password
 * screen until they pick a new one: every other route in the app is off limits.
 */
export function RequirePasswordChange() {
  const { data: user } = useCurrentUser()

  if (user?.must_change_password) {
    return <Navigate replace to="/change-password" />
  }

  return <Outlet />
}
