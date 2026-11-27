import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { childAlertQuery, childAlertsQuery } from '@/entities/alert/api'
import { pickLatestAlert } from '@/entities/alert/latest'
import {
  helpLockEndsAt,
  isAlertLockingLearning,
  type LearningLock,
} from '@/features/training/learning-lock'
import { ErrorCode, hasErrorCode, isApiError } from '@/shared/api/api-error'

const ALERT_LOCK_REFETCH_MS = 10_000
const MAX_TIMEOUT_MS = 2 ** 31 - 1

function isAuthError(error: unknown): boolean {
  return isApiError(error) && (error.status === 401 || error.status === 403)
}

function readDevOverride(params: URLSearchParams): boolean | null {
  if (!import.meta.env.DEV) return null
  const value = params.get('locked')
  if (value === '1') return true
  if (value === '0') return false
  return null
}

/**
 * 재난 중이면 학습을 잠근다. 잠긴 학습 화면은 홈(알림 화면)으로 바꿔 보낸다(K-07 잠금 카드는 쓰지 않는다). 규칙은 learning-lock.ts 와 README 의 "아이 재난 알림" 절에 있다.
 * - 알림 목록이나 최근 알림 상세를 처음 불러오는 동안은 `loading` 이다.
 * - 목록을 한 번도 못 불러왔으면(오류, 오프라인) 잠그지 않는다. 훈련 API 도 같은 이유로 실패해 각 화면의 오류, 오프라인 안내가 보인다.
 * - 최근 알림이 있는데 상세만 못 불러오면 응답 여부를 몰라 안전 쪽으로 잠근다.
 * - 개발 서버에서는 `?locked=1`(강제 잠금, 홈으로 보냄), `?locked=0`(강제 해제, 새 알림 이동도 건너뜀)으로 바로 확인할 수 있다.
 */
export function useLearningLock(): LearningLock {
  const [params] = useSearchParams()
  const override = readDevOverride(params)

  const list = useQuery({
    ...childAlertsQuery(),
    enabled: override === null,
    refetchInterval: (query) =>
      isAuthError(query.state.error) ? false : ALERT_LOCK_REFETCH_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: (query) =>
      isAuthError(query.state.error) ? false : 'always',
  })

  const latest = override === null ? pickLatestAlert(list.data) : null

  const detail = useQuery({
    ...childAlertQuery(latest?.id ?? 0),
    enabled: override === null && latest !== null,
  })

  const endsAt = helpLockEndsAt(detail.data)
  const [tick, setTick] = useState(0)

  // HELP 응답 뒤 30분이 지나면 화면을 열어 둔 채로도 잠금을 푼다.
  useEffect(() => {
    if (override !== null || endsAt === null) return undefined
    const remaining = endsAt - Date.now()
    if (remaining <= 0) return undefined
    const delay = Math.min(remaining, MAX_TIMEOUT_MS)
    const timer = window.setTimeout(() => setTick((n) => n + 1), delay)
    return () => window.clearTimeout(timer)
    // tick 은 타이머가 조금 일찍 울려 아직 잠가야 할 때 남은 시간만큼 다시 맞추려고 넣는다.
  }, [override, endsAt, tick])

  if (override !== null) return override ? 'locked' : 'unlocked'
  if (!list.data) {
    // 첫 조회가 한 번이라도 실패했으면 다시 시도하거나 10초마다 다시 부르는 중에도 기다리지 않는다.
    // 훈련 API 도 같은 이유로 실패해 화면의 오류, 오프라인 안내가 보인다.
    const failedBefore = list.failureCount > 0 || list.errorUpdateCount > 0
    return list.isPending && list.fetchStatus === 'fetching' && !failedBefore
      ? 'loading'
      : 'unlocked'
  }
  if (!latest) return 'unlocked'
  if (hasErrorCode(detail.error, ErrorCode.ALERT_NOT_FOUND)) return 'unlocked'
  if (detail.data) {
    return isAlertLockingLearning(detail.data) ? 'locked' : 'unlocked'
  }
  if (detail.isError || detail.fetchStatus === 'paused') return 'locked'
  return 'loading'
}
