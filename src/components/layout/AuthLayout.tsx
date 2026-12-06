import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { CourtLines } from '@/components/layout/CourtLines'
import { Wordmark } from '@/components/layout/Wordmark'

type AuthLayoutProps = {
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
}

/** Sign-in and sign-up screens: a court panel beside (or above, on phones) the form. */
export function AuthLayout({ title, description, children, footer }: AuthLayoutProps) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative isolate flex h-44 items-end overflow-hidden bg-court px-6 pb-6 text-court-line sm:h-56 lg:h-auto lg:items-start lg:p-12">
        <CourtLines className="absolute inset-x-0 -top-[55%] -z-10 mx-auto w-[min(85%,22rem)] text-court-line/35 lg:top-1/2 lg:w-[min(70%,26rem)] lg:-translate-y-1/2" />
        <Link to="/" className="rounded-sm">
          <Wordmark className="text-4xl lg:text-5xl" />
        </Link>
        <p className="absolute bottom-12 left-12 hidden max-w-xs text-lg text-court-line/80 lg:block">
          Fair games for every level, every club night.
        </p>
      </aside>

      <main className="flex justify-center px-6 py-10 sm:py-14 lg:items-center">
        <div className="w-full max-w-sm">
          <h1 className="text-3xl font-bold">{title}</h1>
          {description && <p className="mt-1.5 text-muted-foreground">{description}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-sm text-muted-foreground">{footer}</div>}
        </div>
      </main>
    </div>
  )
}
