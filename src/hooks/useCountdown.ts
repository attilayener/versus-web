import { useCallback, useEffect, useState } from 'react'

type CountdownState = { until: number; now: number }

/**
 * A once-a-second countdown. Returns the whole seconds left (0 when idle or done)
 * and `start(seconds)` to begin a new countdown, e.g. from an event handler.
 */
export function useCountdown(): [secondsLeft: number, start: (seconds: number) => void] {
  const [state, setState] = useState<CountdownState | null>(null)
  const until = state?.until ?? null

  useEffect(() => {
    if (until === null) {
      return
    }

    const timer = setInterval(() => {
      const now = Date.now()
      setState((current) => (current ? { ...current, now } : current))
      if (now >= until) {
        clearInterval(timer)
      }
    }, 1000)

    return () => clearInterval(timer)
  }, [until])

  const start = useCallback((seconds: number) => {
    const now = Date.now()
    setState({ until: now + seconds * 1000, now })
  }, [])

  const secondsLeft = state ? Math.max(0, Math.ceil((state.until - state.now) / 1000)) : 0

  return [secondsLeft, start]
}
