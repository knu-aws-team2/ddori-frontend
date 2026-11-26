import { useQuery } from '@tanstack/react-query'
import { apiClient, callApi } from '@/shared/api/client'
import type { components } from '@/shared/api/schema'

/** 로그인한 아이 자신의 정보. 지역이 없던 시절에 만든 아이는 regionName 이 null 로 온다. */
export type ChildMe = components['schemas']['ChildMeResponse']

export const childKeys = {
  all: ['child'] as const,
  me: () => [...childKeys.all, 'me'] as const,
}

export function fetchChildMe(signal?: AbortSignal): Promise<ChildMe> {
  return callApi(() => apiClient.GET('/api/children/me', { signal }))
}

/** 아이 토큰으로 부르는 내 정보(이름, 지역). */
export function useChildMe() {
  return useQuery({
    queryKey: childKeys.me(),
    queryFn: ({ signal }) => fetchChildMe(signal),
  })
}
