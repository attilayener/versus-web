import { Link, Outlet } from 'react-router'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Wordmark } from '@/components/layout/Wordmark'
import { useCurrentUser } from '@/lib/auth'

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

/** Signed-in layout: a slim court-green bar above a single content column. */
export function AppShell() {
  const { data: user } = useCurrentUser()

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 bg-court text-court-line">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="rounded-sm">
            <Wordmark className="text-2xl" />
          </Link>
          {user && (
            <div className="flex items-center gap-2.5">
              <span className="hidden text-sm font-medium sm:inline">{user.display_name}</span>
              <Avatar className="size-8">
                <AvatarFallback className="bg-court-deep text-xs font-semibold text-court-line">
                  {initials(user.display_name)}
                </AvatarFallback>
              </Avatar>
            </div>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  )
}
