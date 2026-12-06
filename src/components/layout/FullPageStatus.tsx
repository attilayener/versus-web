import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'

export function FullPageLoader() {
  return (
    <div className="grid min-h-dvh place-items-center" role="status" aria-label="Loading">
      <Spinner className="size-6 text-court" />
    </div>
  )
}

export function FullPageError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-sm text-center">
        <h1 className="text-2xl font-bold">Versus can't reach the server</h1>
        <p className="mt-2 text-muted-foreground">Check your connection, then try again.</p>
        <Button className="mt-6" onClick={onRetry}>
          Try again
        </Button>
      </div>
    </div>
  )
}
