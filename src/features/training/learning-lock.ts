import type { ChildAlertDetail } from '@/entities/alert/api'
import { REPLIED_ALERT_HOLD_MS } from '@/entities/alert/latest'
import { parseUtc } from '@/shared/lib/format-seoul-time'

/**
 * 학습 잠금 상태(K-07).
 * - `loading`: 잠글지 아직 모른다. 훈련이 잠깐 보였다 홈으로 바뀌지 않게 자리만 잡는다.
 * - `locked`: 재난 중이라 학습 화면이 홈(알림 화면)으로 바꿔 보낸다.
 * - `unlocked`: 훈련을 할 수 있다.
 */
export type LearningLock = 'loading' | 'locked' | 'unlocked'

/**
 * HELP 응답으로 잠긴 상태가 끝나는 시각(밀리초).
 * 아이 홈(/child)이 응답 뒤 화면을 보여 주는 시간(REPLIED_ALERT_HOLD_MS)과 같아서, 홈이 평상시로 돌아오면 함께 풀린다.
 * HELP 응답이 아니거나 응답 시각을 읽지 못하면 null 이다.
 */
export function helpLockEndsAt(
  detail: ChildAlertDetail | null | undefined,
): number | null {
  if (detail?.myReply?.status !== 'HELP') return null
  const respondedAt = parseUtc(detail.myReply.respondedAt)
  if (!Number.isFinite(respondedAt)) return null
  return respondedAt + REPLIED_ALERT_HOLD_MS
}

/**
 * 가장 최근 알림 상세를 기준으로 학습을 잠글지 판단한다(K-07).
 * - 아직 응답하지 않았으면(myReply 없음) 잠근다.
 * - "괜찮아요"(SAFE)로 응답하면 즉시 잠금을 푼다.
 * - "도와줘요"(HELP)로 응답한 뒤 30분(REPLIED_ALERT_HOLD_MS) 동안은 잠그고, 지나면 푼다.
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
