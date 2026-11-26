import { useQuery } from '@tanstack/react-query'
import { apiClient, callApi } from '@/shared/api/client'
import type { components } from '@/shared/api/schema'

export type RegionGroup = components['schemas']['RegionGroup']

export const regionKeys = {
  all: ['region'] as const,
  list: () => [...regionKeys.all, 'list'] as const,
}

export function fetchRegions(signal?: AbortSignal): Promise<RegionGroup[]> {
  return callApi(() => apiClient.GET('/api/regions', { signal }))
}

/** 지역 목록은 고정값이라 한 번 불러 로그인한 동안 그대로 쓴다. */
export function useRegions() {
  return useQuery({
    queryKey: regionKeys.list(),
    queryFn: ({ signal }) => fetchRegions(signal),
    staleTime: Infinity,
    gcTime: Infinity,
  })
}
