import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import {
  alertKeys,
  childAlertQuery,
  type ChildAlert,
  type ChildAlertDetail,
} from '@/entities/alert/api'
import { isAuthError } from '@/features/child-alerts/use-child-alerts'
import { ErrorCode, hasErrorCode } from '@/shared/api/api-error'
import { useDocumentVisible } from '@/shared/lib/use-document-visible'

/** 쉬운 말 변환(PENDING)을 기다리며 다시 부르는 간격과 최대 횟수. */
export const PENDING_REFETCH_MS = 3_000
export const MAX_PENDING_REFETCHES = 10

/** 목록과 상세가 같은 알림을 같은 상태로 보고 있는지 비교하는 값. */
function stateSignature(alert: ChildAlert | ChildAlertDetail): string {
  return [
    alert.conversionStatus ?? '',
    alert.remindCount ?? 0,
    alert.lastRemindedAt ?? '',
  ].join('|')
}

/**
 * 알림 한 건. alertId 가 null 이면 부르지 않는다.
 * - PENDING 이면 3초마다 최대 10번 다시 부르고 멈춘다. 횟수는 알림마다 새로 센다.
 *   백그라운드 탭에서는 멈추고, 401, 403, ALERT_NOT_FOUND 에서도 멈춘다.
 * - 이 훅이 PENDING 을 본 뒤 DONE 이 되면 justConverted 가 true 다. 화면은 문장이 바뀌었다고 알린다.
 * - ALERT_NOT_FOUND 면 목록도 다시 부른다(목록에서 사라졌을 수 있다).
 * - listed(목록의 같은 알림)의 변환 상태나 재알림 값이 바뀌었는데 상세와 다르면 상세를 다시 부른다.
 *   변환이 늦게 끝나거나 재알림이 와도 화면을 나가지 않고 따라간다.
 */
export function useChildAlertDetail(
  alertId: number | null,
  listed: ChildAlert | null = null,
) {
  const queryClient = useQueryClient()
  const visible = useDocumentVisible()
  const query = useQuery({
    ...childAlertQuery(alertId ?? 0),
    enabled: alertId !== null,
  })
  const [polls, setPolls] = useState<{ alertId: number | null; count: number }>(
    { alertId, count: 0 },
  )
  const pendingRefetches = polls.alertId === alertId ? polls.count : 0
  const [sawPendingFor, setSawPendingFor] = useState<number | null>(null)

  const notFound = hasErrorCode(query.error, ErrorCode.ALERT_NOT_FOUND)
  const status = query.data?.conversionStatus
  const pending = status === 'PENDING'
  if (pending && alertId !== null && sawPendingFor !== alertId) {
    setSawPendingFor(alertId)
  }
  const canPoll =
    alertId !== null &&
    visible &&
    pending &&
    !notFound &&
    !isAuthError(query.error) &&
    pendingRefetches < MAX_PENDING_REFETCHES
  const { refetch, isFetching } = query

  // 한 번 부를 때마다(pendingRefetches 가 바뀔 때마다) 다음 차례를 잡는다.
  // 응답이 빨라 isFetching 이 바뀐 것이 그려지지 않아도 멈추지 않게 횟수도 의존성에 둔다.
  useEffect(() => {
    if (!canPoll || isFetching) return undefined
    const timer = window.setTimeout(() => {
      setPolls((previous) => ({
        alertId,
        count: (previous.alertId === alertId ? previous.count : 0) + 1,
      }))
      void refetch()
    }, PENDING_REFETCH_MS)
    return () => window.clearTimeout(timer)
  }, [alertId, canPoll, isFetching, pendingRefetches, refetch])

  // 상세 값은 ref 로 읽어 목록 값이 바뀔 때만 비교한다. 상세만 바뀌었을 때(폴링)는 다시 부르지 않는다.
  const detailRef = useRef(query.data)
  useEffect(() => {
    detailRef.current = query.data
  })
  const listedSignature = listed ? stateSignature(listed) : null
  useEffect(() => {
    const current = detailRef.current
    if (alertId === null || listedSignature === null || !current) return
    if (stateSignature(current) === listedSignature) return
    void queryClient.invalidateQueries({
      queryKey: alertKeys.childDetail(alertId),
      exact: true,
    })
  }, [alertId, listedSignature, queryClient])

  useEffect(() => {
    if (!notFound) return
    // 사라진 알림이 목록에 남아 있지 않게 바로 다시 부른다.
    void queryClient.invalidateQueries({
      queryKey: alertKeys.childList(),
      refetchType: 'all',
    })
  }, [notFound, queryClient])

  return {
    query,
    notFound,
    /** PENDING 인데 다시 부르기를 다 써서 멈췄다. */
    pendingGaveUp:
      pending && pendingRefetches >= MAX_PENDING_REFETCHES && !isFetching,
    /** 이 훅이 PENDING 을 본 알림이 DONE 이 됐다. */
    justConverted:
      alertId !== null && sawPendingFor === alertId && status === 'DONE',
  }
}
