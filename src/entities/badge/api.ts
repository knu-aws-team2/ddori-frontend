import { queryOptions, useQuery } from '@tanstack/react-query'
import { apiClient, callApi } from '@/shared/api/client'
import type { components } from '@/shared/api/schema'

/**
 * GET /api/children/me/badges 한 건(backend ChildBadgeResponse).
 * 명세 타입에는 null 이 없지만 공통 배지는 sectionId, sectionCode 가 null,
 * 아직 받지 않은 배지는 earnedAt 이 null 로 온다.
 */
export type ChildBadge = Omit<
  components['schemas']['ChildBadgeResponse'],
  'sectionId' | 'sectionCode' | 'earnedAt'
> & {
  sectionId?: number | null
  sectionCode?: string | null
  earnedAt?: string | null
}

export const badgeKeys = {
  all: ['badge'] as const,
  childList: () => [...badgeKeys.all, 'child-list'] as const,
}

export function fetchChildBadges(signal?: AbortSignal): Promise<ChildBadge[]> {
  return callApi(() => apiClient.GET('/api/children/me/badges', { signal }))
}

export function childBadgesQuery() {
  return queryOptions({
    queryKey: badgeKeys.childList(),
    queryFn: ({ signal }) => fetchChildBadges(signal),
  })
}

/** 아이 토큰. 획득한 배지와 미획득 배지 진행도를 함께 조회한다(BADGE-01). */
export function useChildBadges() {
  return useQuery(childBadgesQuery())
}
