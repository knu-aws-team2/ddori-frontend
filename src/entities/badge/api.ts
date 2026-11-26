import { queryOptions, useQuery } from '@tanstack/react-query'
import { apiClient, callApi } from '@/shared/api/client'
import type { components } from '@/shared/api/schema'

/**
 * GET /api/children/me/badges 한 건(backend ChildBadgeResponse).
 * 보호자용 GET /api/guardians/me/children/{childId}/badges 도 같은 모양, 같은 값이다.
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
  // 보호자가 보는 아이별 배지. 아이 화면의 childList 와 캐시가 섞이지 않게 childId 를 넣는다.
  guardianChildList: (childId: number) =>
    [...badgeKeys.all, 'guardian-child-list', childId] as const,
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

export function fetchGuardianChildBadges(
  childId: number,
  signal?: AbortSignal,
): Promise<ChildBadge[]> {
  return callApi(() =>
    apiClient.GET('/api/guardians/me/children/{childId}/badges', {
      params: { path: { childId } },
      signal,
    }),
  )
}

export function guardianChildBadgesQuery(childId: number) {
  return queryOptions({
    queryKey: badgeKeys.guardianChildList(childId),
    queryFn: ({ signal }) => fetchGuardianChildBadges(childId, signal),
  })
}

/**
 * 보호자 토큰. 내 아이의 배지 5종을 아이 화면과 같은 값으로 조회한다(BADGE-01).
 * 내 아이가 아니거나 없는 아이면 404 CHILD_NOT_FOUND 다.
 */
export function useGuardianChildBadges(childId: number) {
  return useQuery(guardianChildBadgesQuery(childId))
}
