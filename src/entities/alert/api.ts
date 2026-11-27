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
  /** text 는 key 에만 쓴다. backend 가 같은 문장을 읽으므로 문장이 바뀌면 음성도 새로 받는다. */
  childVoice: (alertId: number, text: string) =>
    [...alertKeys.all, 'child-voice', alertId, text] as const,
  guardianList: () => [...alertKeys.all, 'guardian-list'] as const,
}

/**
 * 보호자가 보는 알림 한 건. children 에 그 알림 지역에 맞는 내 아이의 응답 상태가 아이 id 순으로 온다.
 * 명세 타입에는 null 이 없지만 backend 는 reply, location, noResponseSince, lastRemindedAt 이 없으면 null 을 준다.
 * noResponseSince 는 첫 재알림 시각, lastRemindedAt 은 마지막 재알림 시각이다. 한 번만 재알림했으면 둘이 같다.
 */
export type GuardianAlert = components['schemas']['GuardianAlertResponse']
export type GuardianChildReply = components['schemas']['ChildReply']
/** 보호자 쪽 응답. 아이 쪽(SavedReply)과 달리 "도와줘요" 위치를 담는다. 위치는 메모리의 Query 캐시에만 둔다. */
export type AlertReply = components['schemas']['AlertReplyResponse']

/** 보호자 토큰. 최근 7일, 내 아이 지역 알림, 최신순, 최대 20건. 해당하는 알림이 없으면 빈 배열이다. */
export function fetchGuardianAlerts(
  signal?: AbortSignal,
): Promise<GuardianAlert[]> {
  return callApi(() => apiClient.GET('/api/guardians/me/alerts', { signal }))
}

/** 보호자 실시간 갱신 스트림 경로. 보호자 토큰이 필요하다. 같은 출처의 상대 경로만 쓴다. */
export const GUARDIAN_EVENTS_PATH = '/api/guardians/me/events'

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

/** 아이 토큰. 알림의 쉬운 말을 읽어 주는 MP3. 만들지 못하면 502 VOICE_SYNTHESIS_FAILED, 지금 못 만들면 503 VOICE_UNAVAILABLE 이다. */
export function fetchChildAlertVoice(
  alertId: number,
  signal?: AbortSignal,
): Promise<Blob> {
  return callApi(() =>
    apiClient.GET('/api/children/me/alerts/{alertId}/voice', {
      params: { path: { alertId } },
      parseAs: 'blob',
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

/** 알림 음성. 같은 문장이면 다시 받지 않고, 실패하면 자동으로 다시 시도하지 않는다. */
export function childAlertVoiceQuery(alertId: number, text: string) {
  return queryOptions({
    queryKey: alertKeys.childVoice(alertId, text),
    queryFn: ({ signal }) => fetchChildAlertVoice(alertId, signal),
    retry: false,
    staleTime: Infinity,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}
