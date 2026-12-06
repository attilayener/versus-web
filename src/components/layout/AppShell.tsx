import { LogOut } from 'lucide-react'
import { Link, Outlet } from 'react-router'
import { Wordmark } from '@/components/layout/Wordmark'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useCurrentUser, useSignOut, type User } from '@/lib/auth'

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

function AccountMenu({ user }: { user: User }) {
  const signOut = useSignOut()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Account menu for ${user.display_name}`}
        className="flex items-center gap-2.5 rounded-full py-1 pr-1 pl-3 hover:bg-court-deep"
      >
        <span className="hidden text-sm font-medium sm:inline">{user.display_name}</span>
        <Avatar className="size-8">
          <AvatarFallback className="bg-court-deep text-xs font-semibold text-court-line">
            {initials(user.display_name)}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuLabel className="font-normal">
          <span className="block font-medium text-foreground">{user.display_name}</span>
          <span className="block text-muted-foreground">@{user.username}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={signOut.isPending} onSelect={() => signOut.mutate()}>
          <LogOut />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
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
          {user && <AccountMenu user={user} />}
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  )
}
