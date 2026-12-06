import { queryOptions, useQuery } from '@tanstack/react-query'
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
