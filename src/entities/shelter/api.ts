import { queryOptions, useQuery } from '@tanstack/react-query'
import { apiClient, callApi } from '@/shared/api/client'
import type { components } from '@/shared/api/schema'

/** GET /api/children/me/shelters 한 건(backend ShelterResponse). */
export type Shelter = components['schemas']['ShelterResponse']

export const shelterKeys = {
  all: ['shelter'] as const,
  childList: () => [...shelterKeys.all, 'child-list'] as const,
}

export function fetchChildShelters(signal?: AbortSignal): Promise<Shelter[]> {
  return callApi(() => apiClient.GET('/api/children/me/shelters', { signal }))
}

export function childSheltersQuery() {
  return queryOptions({
    queryKey: shelterKeys.childList(),
    queryFn: ({ signal }) => fetchChildShelters(signal),
  })
}

/**
 * 아이 토큰으로 우리 동네 대피소 목록을 조회한다(SHELTER-01).
 * 서버는 아이 위치를 받지 않으며, 이름 순서대로 돌려준다.
 */
export function useChildShelters() {
  return useQuery(childSheltersQuery())
}
