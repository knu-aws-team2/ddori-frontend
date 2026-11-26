import { useQuery } from '@tanstack/react-query'
import { apiClient, callApi } from '@/shared/api/client'
import type { components } from '@/shared/api/schema'

export type Guardian = components['schemas']['GuardianResponse']

export const guardianKeys = {
  all: ['guardian'] as const,
  me: () => [...guardianKeys.all, 'me'] as const,
}

export function fetchMyGuardian(signal?: AbortSignal): Promise<Guardian> {
  return callApi(() => apiClient.GET('/api/guardians/me', { signal }))
}

export function useMyGuardian() {
  return useQuery({
    queryKey: guardianKeys.me(),
    queryFn: ({ signal }) => fetchMyGuardian(signal),
  })
}
