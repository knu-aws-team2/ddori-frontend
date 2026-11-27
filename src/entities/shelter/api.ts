import { queryOptions, useQuery } from '@tanstack/react-query'
import { apiClient, callApi } from '@/shared/api/client'
import type { components } from '@/shared/api/schema'

/** GET /api/children/me/shelters 한 건(backend ShelterResponse). 보호자용 목록도 같은 모양이다. */
export type Shelter = components['schemas']['ShelterResponse']

export const shelterKeys = {
  all: ['shelter'] as const,
  childList: () => [...shelterKeys.all, 'child-list'] as const,
  // 보호자용은 아이마다 지역이 달라 childId 를 키에 넣는다. 아이용 childList() 와 캐시가 섞이지 않는다.
  guardianChildList: (childId: number) =>
    [...shelterKeys.all, 'guardian-child-list', childId] as const,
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

export function fetchGuardianChildShelters(
  childId: number,
  signal?: AbortSignal,
): Promise<Shelter[]> {
  return callApi(() =>
    apiClient.GET('/api/guardians/me/children/{childId}/shelters', {
      params: { path: { childId } },
      signal,
    }),
  )
}

export function guardianChildSheltersQuery(childId: number) {
  return queryOptions({
    queryKey: shelterKeys.guardianChildList(childId),
    queryFn: ({ signal }) => fetchGuardianChildShelters(childId, signal),
  })
}

/**
 * 보호자 토큰으로 내 아이 동네 대피소 목록을 조회한다(SHELTER-01).
 * 아이용과 같은 모양, 같은 순서(이름 순)다. 남의 아이나 없는 아이는 404 CHILD_NOT_FOUND 다.
 * childId 가 없으면(아이 목록 전, 지역 없는 아이) 부르지 않는다.
 */
export function useGuardianChildShelters(childId: number | null) {
  return useQuery({
    ...guardianChildSheltersQuery(childId ?? 0),
    enabled: childId !== null,
  })
}
