import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { childAlertQuery, childAlertsQuery } from '@/entities/alert/api'
import {
  helpLockEndsAt,
  isAlertLockingLearning,
  pickLatestAlert,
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
 * 재난 중이면 학습을 잠근다(K-07).
 * - 가장 최근 재난 알림에 아직 응답하지 않았거나 "도와줘요"(HELP) 상태(30분 이내)이면 true.
 * - "괜찮아요"(SAFE)로 응답하거나 활성 알림이 없으면 false.
 * - 개발 서버에서는 `?locked=1`(강제 잠금), `?locked=0`(강제 해제)으로 바로 확인할 수 있다.
 */
export function useLearningLock(): boolean {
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
  const [, setTick] = useState(0)

  // HELP 응답 뒤 30분이 지나면 화면을 열어 둔 채로도 잠금을 푼다.
  useEffect(() => {
    if (override !== null || endsAt === null) return undefined
    const remaining = endsAt - Date.now()
    if (remaining <= 0) return undefined
    const delay = Math.min(remaining, MAX_TIMEOUT_MS)
    const timer = window.setTimeout(() => setTick((n) => n + 1), delay)
    return () => window.clearTimeout(timer)
  }, [override, endsAt])

  if (override !== null) return override
  if (!latest) return false
  if (hasErrorCode(detail.error, ErrorCode.ALERT_NOT_FOUND)) return false
  if (detail.data) return isAlertLockingLearning(detail.data)
  // 목록으로 최근 알림이 확인됐는데 상세 조회만 일시 실패하면 안전 쪽으로 잠근다.
  return detail.isError
}
