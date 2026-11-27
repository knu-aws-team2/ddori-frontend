import { queryOptions } from '@tanstack/react-query'
import { apiClient, callApi } from '@/shared/api/client'
import type { components } from '@/shared/api/schema'

export type PushSubscriptionBody =
  components['schemas']['PushSubscriptionRequest']

export const pushKeys = {
  all: ['push'] as const,
  publicKey: () => ['push', 'public-key'] as const,
}

/** VAPID 공개키. 서버에 키가 없으면 503 PUSH_UNAVAILABLE 이라 다시 시도하지 않는다. */
export function pushPublicKeyQuery() {
  return queryOptions({
    queryKey: pushKeys.publicKey(),
    queryFn: async ({ signal }): Promise<string> => {
      const data = await callApi(() =>
        apiClient.GET('/api/push/public-key', { signal }),
      )
      return data.publicKey ?? ''
    },
    retry: false,
    staleTime: Infinity,
  })
}

/** 현재 토큰의 사용자에게 기기 구독을 저장한다. 같은 endpoint 는 주인을 덮어쓴다. */
export async function savePushSubscription(
  body: PushSubscriptionBody,
): Promise<void> {
  await callApi(() => apiClient.PUT('/api/push/subscriptions', { body }))
}

/**
 * 로그아웃할 때 부른다. 토큰은 호출자가 직접 넘긴다(세션을 지운 뒤라 저장소에 없을 수 있다).
 * 로그아웃을 오래 막지 않도록 3초 안에 끝내지 못하면 포기한다.
 */
export async function deletePushSubscription(
  endpoint: string,
  token: string,
): Promise<void> {
  await callApi(() =>
    apiClient.DELETE('/api/push/subscriptions', {
      body: { endpoint },
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(3000),
    }),
  )
}
