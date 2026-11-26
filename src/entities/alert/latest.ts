import type { ChildAlert } from '@/entities/alert/api'
import { parseUtc } from '@/shared/lib/format-seoul-time'

// 아이 홈(/child)과 학습 잠금(K-07)이 함께 쓰는 "지금 알림" 규칙. 한쪽만 바꾸면 두 화면이 다른 알림을 보게 된다.

/**
 * 응답한 알림을 응답 뒤 화면으로 보여 주는 시간. 지나면 홈은 평상시로 돌아가고,
 * "도와줘요"로 응답해 잠겼던 학습도 함께 풀린다.
 */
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
