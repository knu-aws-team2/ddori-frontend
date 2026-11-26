import { queryOptions } from '@tanstack/react-query'
import { apiClient, callApi } from '@/shared/api/client'
import type { components } from '@/shared/api/schema'

/**
 * 아이 지역 알림 목록의 한 건.
 * 명세 타입에는 null 이 없지만 backend 는 재알림이 없으면 lastRemindedAt 을 null 로 준다.
 */
export type ChildAlert = components['schemas']['ChildAlertResponse']

/**
 * 알림 한 건. 목록 필드에 myReply, actionCards 가 더해진다.
 * 응답하지 않았으면 myReply 는 null 이다(명세 타입에는 null 이 없다).
 */
export type ChildAlertDetail = components['schemas']['ChildAlertDetailResponse']

export type AlertTerm = components['schemas']['Term']

export type AlertReplyRequest = components['schemas']['AlertReplyRequest']
export type ReplyStatus = AlertReplyRequest['status']
/** 위도(-90~90), 경도(-180~180), 정확도(미터, 0 이상). "도와줘요"에만 붙인다. */
export type ReplyLocation = components['schemas']['ReplyLocation']
/** 화면이 쓰는 응답. 위치는 캐시에 남기지 않으려고 뺀다. */
export type SavedReply = Pick<
  components['schemas']['AlertReplyResponse'],
  'status' | 'respondedAt'
>

/** 따라 하기 행동 카드 한 장. 상세에만 있다. 화면에서는 sortActionCards 로 정리해 쓴다. */
export type ActionCard = components['schemas']['ActionCardResponse']

export const alertKeys = {
  all: ['alert'] as const,
  childList: () => [...alertKeys.all, 'child-list'] as const,
  childDetail: (alertId: number) =>
    [...alertKeys.all, 'child-detail', alertId] as const,
}

export function fetchChildAlerts(signal?: AbortSignal): Promise<ChildAlert[]> {
  return callApi(() => apiClient.GET('/api/children/me/alerts', { signal }))
}

export function fetchChildAlert(
  alertId: number,
  signal?: AbortSignal,
): Promise<ChildAlertDetail> {
  return callApi(() =>
    apiClient.GET('/api/children/me/alerts/{alertId}', {
      params: { path: { alertId } },
      signal,
    }),
  )
}

/**
 * 아이 토큰. 알림에 "괜찮아요"(SAFE)나 "도와줘요"(HELP)로 답한다. 마지막에 보낸 값이 남는다.
 * 응답의 위치는 버리고 status, respondedAt 만 돌려준다.
 */
export async function replyToAlert(
  alertId: number,
  body: AlertReplyRequest,
  signal?: AbortSignal,
): Promise<SavedReply> {
  const saved = await callApi(() =>
    apiClient.PUT('/api/children/me/alerts/{alertId}/reply', {
      params: { path: { alertId } },
      body,
      signal,
    }),
  )
  return { status: saved.status, respondedAt: saved.respondedAt }
}

/** 상세의 myReply 에서 위치를 뺀다. 위치는 보호자만 보면 되고 아이 화면 캐시에 남기지 않는다. */
function withoutReplyLocation(detail: ChildAlertDetail): ChildAlertDetail {
  const reply = detail.myReply
  if (!reply) return detail
  return {
    ...detail,
    myReply: {
      alertId: reply.alertId,
      status: reply.status,
      respondedAt: reply.respondedAt,
    },
  }
}

/** 아이 토큰. 최근 7일, 내 지역, 최신순, 최대 20건. 지역이 없는 아이는 빈 목록이다. */
export function childAlertsQuery() {
  return queryOptions({
    queryKey: alertKeys.childList(),
    queryFn: ({ signal }) => fetchChildAlerts(signal),
  })
}

/** 아이 토큰. 없거나, 내 지역이 아니거나, 7일이 지났으면 404 ALERT_NOT_FOUND 다. */
export function childAlertQuery(alertId: number) {
  return queryOptions({
    queryKey: alertKeys.childDetail(alertId),
    queryFn: async ({ signal }) =>
      withoutReplyLocation(await fetchChildAlert(alertId, signal)),
  })
}
