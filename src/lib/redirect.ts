/**
 * Only allow in-app redirect targets. The value is resolved the way the browser
 * would (so tricks like `/\evil.example` or embedded tabs are caught) and kept
 * only if it stays on this origin.
 */
export function safeNextPath(next: string | null): string {
  if (!next || !next.startsWith('/')) {
    return '/'
  }

  try {
    const url = new URL(next, window.location.origin)
    return url.origin === window.location.origin ? url.pathname + url.search + url.hash : '/'
  } catch {
    return '/'
  }
}
