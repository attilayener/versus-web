import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { api, ApiError } from '@/lib/api'

export type User = {
  id: number
  username: string
  display_name: string
  must_change_password: boolean
  created_at: string | null
}

export const currentUserKey = ['current-user'] as const

/** The signed-in user, or null when signed out. */
export const currentUserQuery = queryOptions({
  queryKey: currentUserKey,
  queryFn: async (): Promise<User | null> => {
    try {
      const { data } = await api<{ data: User }>('GET', '/api/user')
      return data
    } catch (error) {
      if (error instanceof ApiError && error.isUnauthenticated) {
        return null
      }
      throw error
    }
  },
  staleTime: 5 * 60 * 1000,
})

export function useCurrentUser() {
  return useQuery(currentUserQuery)
}

/** Navigation state marking the move to sign-in as a deliberate sign-out. */
export type SignedOutState = { signedOut: true }

export function isSignedOutState(state: unknown): state is SignedOutState {
  return typeof state === 'object' && state !== null && (state as Partial<SignedOutState>).signedOut === true
}

/**
 * Sign out, clear everything cached for this player and return to sign in.
 * A 401 means the session already ended, which counts as signed out.
 *
 * Order matters: move to /sign-in first (RequireGuest waits on the signed-out
 * state), then cancel any in-flight user fetch so it cannot restore the old
 * player, then clear the cache. Clearing first would let RequireAuth redirect
 * with ?next= pointing at the previous player's page.
 */
export function useSignOut() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  return useMutation({
    mutationFn: async () => {
      try {
        await api('POST', '/api/logout')
      } catch (error) {
        if (!(error instanceof ApiError && error.isUnauthenticated)) {
          throw error
        }
      }
    },
    onSuccess: async () => {
      await navigate('/sign-in', { replace: true, state: { signedOut: true } satisfies SignedOutState })
      await queryClient.cancelQueries({ queryKey: currentUserKey })
      // Clears queries and mutations alike, including the cached sign-in request and its password.
      queryClient.clear()
      queryClient.setQueryData(currentUserKey, null)
      // Drop the signed-out marker so signing straight back in redirects normally.
      await navigate('/sign-in', { replace: true })
      toast.success('Signed out')
    },
    onError: () => {
      toast.error('Couldn’t sign out. Check your connection and try again.')
    },
  })
}
