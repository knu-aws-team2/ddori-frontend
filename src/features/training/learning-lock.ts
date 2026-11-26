import type { ChildAlert, ChildAlertDetail } from '@/entities/alert/api'
import { parseUtc } from '@/shared/lib/format-seoul-time'

/**
 * "도와줘요"(HELP) 응답 뒤 학습 잠금을 유지하는 시간.
 * 아이 홈(/child)의 응답 뒤 화면 유지 시간(30분)과 맞춰, 홈이 평상시로 돌아오면 학습 잠금도 함께 풀린다.
 */
export const HELP_LOCK_HOLD_MS = 30 * 60 * 1000

/**
 * 최근 알림 목록에서 받은 시각(issuedAt)이 가장 늦은 알림을 고른다.
 * id 가 없는 항목은 빼고, 시각이 같거나 읽지 못하면 목록에서 앞선 것을 고른다.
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

/**
 * HELP 응답으로 잠긴 상태가 끝나는 시각(밀리초).
 * HELP 응답이 아니거나 응답 시각을 읽지 못하면 null 이다.
 */
export function helpLockEndsAt(
  detail: ChildAlertDetail | null | undefined,
): number | null {
  if (detail?.myReply?.status !== 'HELP') return null
  const respondedAt = parseUtc(detail.myReply.respondedAt)
  if (!Number.isFinite(respondedAt)) return null
  return respondedAt + HELP_LOCK_HOLD_MS
}

/**
 * 가장 최근 알림 상세를 기준으로 학습을 잠글지 판단한다(K-07).
 * - 아직 응답하지 않았으면(myReply 없음) 잠근다.
 * - "괜찮아요"(SAFE)로 응답하면 즉시 잠금을 푼다.
 * - "도와줘요"(HELP)로 응답한 뒤 30분(HELP_LOCK_HOLD_MS) 동안은 잠그고, 지나면 푼다.
 */
export function isAlertLockingLearning(
  detail: ChildAlertDetail | null | undefined,
  now: number = Date.now(),
): boolean {
  if (!detail) return false
  const reply = detail.myReply
  if (!reply) return true
  if (reply.status === 'SAFE') return false
  if (reply.status === 'HELP') {
    const endsAt = helpLockEndsAt(detail)
    return endsAt === null || now < endsAt
  }
  return false
}
