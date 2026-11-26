import type { ChildAlert, ChildAlertDetail } from '@/entities/alert/api'
import { parseUtc } from '@/shared/lib/format-seoul-time'

// /child 한 화면에서 "지금 보여 줄 알림"을 고르는 규칙. README 의 "아이 재난 알림" 절에도 적는다.
// 1. 목록(최근 7일, 내 지역)에서 받은 시각(issuedAt)이 가장 늦은 알림 하나만 본다. 그보다 앞선 알림은 보지 않는다.
// 2. 그 알림에 아직 응답하지 않았으면 알림 화면(K-02)을 보여 준다.
// 3. 응답했으면 응답 시각(respondedAt)부터 REPLIED_ALERT_HOLD_MS 동안 응답 뒤 화면(K-03, K-04)을 보여 주고, 지나면 평상시(K-01)다.
// 4. 목록이 비었거나 그 알림이 없어졌으면(ALERT_NOT_FOUND) 평상시다.

/** 응답한 알림을 응답 뒤 화면으로 보여 주는 시간. 지나면 평상시 화면으로 돌아간다. */
export const REPLIED_ALERT_HOLD_MS = 30 * 60 * 1000

/**
 * 받은 시각이 가장 늦은 알림. id 가 없는 항목은 뺀다.
 * 시각이 같거나 읽지 못하면 목록 순서(backend 가 최신순으로 준다)에서 앞선 것을 고른다.
 */
export function pickLatestAlert(
  alerts: readonly ChildAlert[] | null | undefined,
): (ChildAlert & { id: number }) | null {
  let picked: (ChildAlert & { id: number }) | null = null
  let pickedTime = -Infinity
  for (const alert of alerts ?? []) {
    if (typeof alert.id !== 'number') continue
    const time = parseUtc(alert.issuedAt)
    const comparable = Number.isFinite(time) ? time : -Infinity
    if (picked === null || comparable > pickedTime) {
      picked = { ...alert, id: alert.id }
      pickedTime = comparable
    }
  }
  return picked
}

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
