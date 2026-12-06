import { useCurrentUser } from '@/lib/auth'

export function HomePage() {
  const { data: user } = useCurrentUser()

  return (
    <section>
      <h1 className="text-3xl font-bold">Hi, {user?.display_name}</h1>
      <p className="mt-2 max-w-prose text-muted-foreground">
        You're not in a club yet. Once you join one, its activities and live queue show up here.
      </p>
    </section>
  )
}
