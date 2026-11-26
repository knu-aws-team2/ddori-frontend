import { useQuery } from '@tanstack/react-query'
import { apiClient, callApi } from '@/shared/api/client'
import type { components } from '@/shared/api/schema'

export type Guardian = components['schemas']['GuardianResponse']
/** 보호자가 등록한 아이. 지역이 없던 시절에 만든 아이는 regionName 이 null 로 온다. */
export type GuardianChild = components['schemas']['ChildResponse']

export const guardianKeys = {
  all: ['guardian'] as const,
  me: () => [...guardianKeys.all, 'me'] as const,
  children: () => [...guardianKeys.all, 'children'] as const,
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

/** 내 아이 목록(GET /api/guardians/me/children). 등록한 순서다. 연결 코드는 담겨 오지 않는다. */
export function fetchMyChildren(
  signal?: AbortSignal,
): Promise<GuardianChild[]> {
  return callApi(() => apiClient.GET('/api/guardians/me/children', { signal }))
}

export function useMyChildren() {
  return useQuery({
    queryKey: guardianKeys.children(),
    queryFn: ({ signal }) => fetchMyChildren(signal),
  })
}
