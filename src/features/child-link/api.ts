import { apiClient, callApi } from '@/shared/api/client'
import type { components } from '@/shared/api/schema'

export type ChildCreateRequest = components['schemas']['ChildCreateRequest']
export type ChildCreateResponse = components['schemas']['ChildCreateResponse']
export type LinkCodeResponse = components['schemas']['LinkCodeResponse']

/** 보호자가 아이를 등록한다. 응답에 첫 연결 코드가 들어 있다. */
export function createChild(
  body: ChildCreateRequest,
): Promise<ChildCreateResponse> {
  return callApi(() => apiClient.POST('/api/guardians/me/children', { body }))
}

/** 새 연결 코드를 받는다. 이전 코드는 바로 못 쓰게 된다. */
export function reissueLinkCode(childId: number): Promise<LinkCodeResponse> {
  return callApi(() =>
    apiClient.POST('/api/guardians/me/children/{childId}/link-code', {
      params: { path: { childId } },
    }),
  )
}
