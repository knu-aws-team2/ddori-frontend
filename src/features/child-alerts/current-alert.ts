import type { ChildAlertDetail, ReplyStatus } from '@/entities/alert/api'
import { REPLIED_ALERT_HOLD_MS } from '@/entities/alert/latest'
import { parseUtc } from '@/shared/lib/format-seoul-time'

// /child 한 화면에서 "지금 보여 줄 알림"을 고르는 규칙. README 의 "아이 재난 알림" 절에도 적는다.
// 1. 목록(최근 7일, 내 지역)에서 받은 시각(issuedAt)이 가장 늦은 알림 하나만 본다(entities/alert/latest.ts 의 pickLatestAlert). 그보다 앞선 알림은 보지 않는다.
// 2. 그 알림에 아직 응답하지 않았으면 알림 화면(K-02)을 보여 준다.
// 3. 응답했으면 응답 시각(respondedAt)부터 REPLIED_ALERT_HOLD_MS 동안 응답 뒤 화면(K-03, K-04)을 보여 주고, 지나면 평상시(K-01)다.
//    "괜찮아요"(K-04) 화면에서 아이가 "다 봤어요"를 누르면 30분을 기다리지 않고 바로 평상시다.
// 4. 목록이 비었거나 그 알림이 없어졌으면(ALERT_NOT_FOUND) 평상시다.

/** 이 화면에서 방금 보낸 응답. 서버가 돌려준 respondedAt 과, 기기 시계로 저장된 걸 안 시각이다. */
export type LocalReply = { respondedAt: string; savedAt: number }

/**
 * 응답 뒤 화면을 그만 보여 줄 시각(밀리초). 응답하지 않았으면 null 이다(계속 알림 화면).
 * 응답 시각을 읽지 못하면 계속 보여 주는 쪽을 고른다.
 * 이 화면에서 방금 보낸 응답(local)이면 서버 시각이 아니라 기기 시계로 저장된 시각부터 센다.
 * 기기 시계가 서버와 어긋나 있어도 응답 직후 화면이 바로 사라지지 않게 한다.
 */
export function replyHoldEndsAt(
  reply: ChildAlertDetail['myReply'] | null | undefined,
  local?: LocalReply | null,
): number | null {
  if (!reply) return null
  if (local && local.respondedAt === reply.respondedAt) {
    return local.savedAt + REPLIED_ALERT_HOLD_MS
  }
  const respondedAt = parseUtc(reply.respondedAt)
  if (!Number.isFinite(respondedAt)) return null
  return respondedAt + REPLIED_ALERT_HOLD_MS
}

/** holdEndsAt(replyHoldEndsAt 결과) 기준으로 지금 알림 화면을 보여 줄지. */
export function isAlertShowing(
  holdEndsAt: number | null,
  now: number = Date.now(),
): boolean {
  return holdEndsAt === null || now < holdEndsAt
}

/**
 * K-04("괜찮아요" 완료) 화면을 닫을 때 저장하는 식별자.
 * SAFE 응답이 아닐 때(미응답, 도와줘요)는 닫을 수 없으므로 null 이다.
 * respondedAt 을 함께 넣어, 같은 알림이라도 다시 도와줘요를 거쳐 새로 괜찮아요로 바뀌면 화면이 다시 열린다.
 */
export function safeDismissSignature(
  alertId: number | null,
  status: ReplyStatus | null | undefined,
  respondedAt: string | null | undefined,
): string | null {
  if (alertId === null || status !== 'SAFE') return null
  return `${alertId}:${respondedAt ?? ''}`
}
