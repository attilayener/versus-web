import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <section className="py-16 text-center">
      <div className="mx-auto max-w-sm">
        <h1 className="text-3xl font-bold">Out of bounds</h1>
        <p className="mt-2 text-muted-foreground">This page doesn't exist or has moved.</p>
        <Button asChild className="mt-6">
          <Link to="/">Go to Versus</Link>
        </Button>
      </div>
    </section>
  )
}
