import { useEffect, useMemo, useState } from 'react'
import { sortActionCards } from '@/entities/alert/action-cards'
import type { ChildAlert } from '@/entities/alert/api'
import { dismissAlert, useDismissedAlert } from '@/entities/alert/dismissed'
import { pickLatestAlert } from '@/entities/alert/latest'
import {
  isAlertShowing,
  replyHoldEndsAt,
  safeDismissSignature,
} from '@/features/child-alerts/current-alert'
import { useAlertReply } from '@/features/child-alerts/use-alert-reply'
import { useChildAlertDetail } from '@/features/child-alerts/use-child-alert-detail'
import { useChildAlerts } from '@/features/child-alerts/use-child-alerts'
import { isApiError } from '@/shared/api/api-error'
import { useOnlineStatus } from '@/shared/lib/use-online-status'

// setTimeout 이 받을 수 있는 가장 긴 시간(약 24.8일).
const MAX_TIMEOUT_MS = 2 ** 31 - 1

/**
 * - `loading`: 목록이나 지금 알림의 상세를 처음 불러오는 중이다.
 * - `error`: 목록을 한 번도 못 불러왔다. problem 으로 오류와 오프라인을 나눈다.
 * - `idle`: 평상시(K-01). 알림이 없거나, 가장 최근 알림에 응답한 지 오래됐다.
 * - `alert`: 알림 화면(K-02~K-04). 어느 화면인지는 reply.view 로 고른다.
 */
export type CurrentAlertMode = 'loading' | 'error' | 'idle' | 'alert'

/** 목록이나 상세를 다시 부르지 못했다. 전에 받은 값이 있으면 그 값을 그대로 둔다. */
export type CurrentAlertProblem = 'error' | 'offline' | null

function problemOf(error: unknown, online: boolean): CurrentAlertProblem {
  if (!online || (isApiError(error) && error.kind === 'network')) {
    return 'offline'
  }
  return 'error'
}

/**
 * /child 한 화면(K-01~K-04)에서 지금 보여 줄 알림과 그 상세, 응답 상태를 묶어 준다.
 * 고르는 규칙은 current-alert.ts 와 README 의 "아이 재난 알림" 절에 있다.
 * - 목록은 보이는 동안 10초마다, 변환 중(PENDING)인 상세는 3초마다 최대 10번 다시 부른다(백그라운드 탭과 401 에서는 멈춘다).
 * - 상세를 못 불러오면 응답 여부를 몰라도 목록 값으로 알림 화면을 보여 준다. 응답 버튼은 그대로 쓸 수 있다.
 * - 응답 뒤 화면을 보여 주는 시간이 지나면 화면을 열어 둔 채로도 평상시로 바뀐다.
 */
export function useCurrentChildAlert() {
  const online = useOnlineStatus()
  const list = useChildAlerts()
  const latest = pickLatestAlert(list.data)
  const alertId = latest?.id ?? null
  const detail = useChildAlertDetail(alertId, latest)
  const data = detail.query.data
  const saved = data?.myReply?.status ?? null
  const reply = useAlertReply(alertId, saved)
  const dismissed = useDismissedAlert('child')

  const holdEndsAt = replyHoldEndsAt(data?.myReply, reply.localReply)
  const effectiveStatus = saved ?? (reply.view.kind === 'safe' ? 'SAFE' : null)
  const effectiveRespondedAt =
    data?.myReply?.respondedAt ?? reply.localReply?.respondedAt ?? null
  const dismissSignature = safeDismissSignature(
    alertId,
    effectiveStatus,
    effectiveRespondedAt,
  )
  const isDismissed =
    dismissSignature !== null && dismissed === dismissSignature

  // 응답 뒤 화면을 보여 주는 시간이 지나면 값을 바꿔 다시 계산하게 한다.
  const [holdTick, setHoldTick] = useState(0)
  const showing = useMemo(
    () => isAlertShowing(holdEndsAt),
    // holdTick 은 시간이 지난 뒤 다시 계산하려고 넣는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [holdEndsAt, holdTick],
  )
  useEffect(() => {
    if (holdEndsAt === null || !showing || isDismissed) return undefined
    const delay = Math.min(Math.max(holdEndsAt - Date.now(), 0), MAX_TIMEOUT_MS)
    const timer = window.setTimeout(() => setHoldTick((n) => n + 1), delay)
    return () => window.clearTimeout(timer)
    // holdTick 은 타이머가 조금 일찍 울려 아직 보여 줄 때 남은 시간만큼 다시 맞추려고 넣는다.
  }, [holdEndsAt, showing, isDismissed, holdTick])

  let mode: CurrentAlertMode
  if (!list.data) mode = list.isError ? 'error' : 'loading'
  else if (!latest || detail.notFound) mode = 'idle'
  else if (data) mode = showing && !isDismissed ? 'alert' : 'idle'
  else if (detail.query.isError) mode = isDismissed ? 'idle' : 'alert'
  else mode = 'loading'

  const alert: ChildAlert | null = mode === 'alert' ? (data ?? latest) : null

  let problem: CurrentAlertProblem = null
  if (list.error) problem = problemOf(list.error, online)
  else if (mode === 'alert' && detail.query.error) {
    problem = problemOf(detail.query.error, online)
  } else if (!online || list.fetchStatus === 'paused') problem = 'offline'

  const { refetch: refetchList } = list
  const { refetch: refetchDetail } = detail.query

  return {
    mode,
    /** mode 가 alert 일 때 보여 줄 알림. 상세를 불러왔으면 상세 값이다. */
    alert,
    /** 행동 카드를 step 순서로. 상세를 불러오기 전이나 카드가 없는 재난이면 빈 배열이다. */
    actionCards: mode === 'alert' ? sortActionCards(data?.actionCards) : [],
    /** 쉬운 말 변환 상태. converting 이면 기본 문장을 보여 주는 중이다. */
    conversion: {
      converting: alert?.conversionStatus === 'PENDING',
      gaveUp: detail.pendingGaveUp,
      justConverted: detail.justConverted,
    },
    /** 응답 상태와 버튼 동작. view.kind 로 K-02(none, saving, error), K-03(help...), K-04(safe)를 고른다. */
    reply,
    problem,
    /** K-04("괜찮아요" 완료) 화면을 닫고 평상시(K-01)로 돌아간다. */
    dismiss: () => {
      if (dismissSignature !== null) dismissAlert('child', dismissSignature)
    },
    /** 오류 화면의 "다시 불러오기". */
    refetch: () => {
      void refetchList()
      if (alertId !== null) void refetchDetail()
    },
  }
}
