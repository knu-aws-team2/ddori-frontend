import { useEffect, useMemo, useState } from 'react'
import { dismissAlert, useDismissedAlert } from '@/entities/alert/dismissed'
import {
  cardKindOf,
  childStatusesOf,
  helpLocationsOf,
  isSafeHolding,
  pickLatestGuardianAlert,
  safeDismissSignature,
  safeHoldEndsAt,
  type GuardianCardKind,
} from '@/features/guardian-alerts/child-state'
import {
  alertRecordsOf,
  guardianRecordsOf,
} from '@/features/guardian-alerts/records'
import {
  cardText,
  connectionNotice,
} from '@/features/guardian-alerts/status-text'
import { useGuardianAlerts } from '@/features/guardian-alerts/use-guardian-alerts'
import { isApiError } from '@/shared/api/api-error'
import { useOnlineStatus } from '@/shared/lib/use-online-status'

// setTimeout 이 받을 수 있는 가장 긴 시간(약 24.8일).
const MAX_TIMEOUT_MS = 2 ** 31 - 1

/**
 * - `loading`: 스트림을 여는 중이거나 첫 조회를 기다린다.
 * - `error`: 아이 상태를 한 번도 못 받았다(조회 실패, 스트림을 못 엶, 401, 403 으로 멈춤). problem 으로 오류와 오프라인을 나눈다.
 * - 그 밖은 StatusCard 네 가지: `idle`(대기, P-01), `waiting`(응답대기, P-02), `safe`(안전, P-03), `emergency`(긴급, P-04).
 */
export type GuardianStatusMode = 'loading' | 'error' | GuardianCardKind

/** 아이 상태를 (다시) 받지 못했다. 전에 받은 값이 있으면 그 값을 그대로 둔다. */
export type GuardianStatusProblem = 'error' | 'offline' | null

function problemOf(error: unknown, online: boolean): GuardianStatusProblem {
  if (!online || (isApiError(error) && error.kind === 'network')) {
    return 'offline'
  }
  return 'error'
}

const CARD_MODES: readonly GuardianStatusMode[] = [
  'idle',
  'waiting',
  'safe',
  'emergency',
]

function isCardMode(mode: GuardianStatusMode): mode is GuardianCardKind {
  return CARD_MODES.includes(mode)
}

/**
 * /guardian 한 화면(P-01~P-04)에서 지금 보여 줄 보호자 상태. 화면은 이 훅 하나로 그린다.
 * 카드를 고르는 규칙은 child-state.ts 의 cardKindOf 와 README 의 "보호자 실시간 상태" 절에 있다.
 * - 가장 최근 알림(issuedAt 이 가장 늦은 것) 한 건만 본다. 그보다 앞선 알림은 카드에 쓰지 않는다.
 * - 알림이 없으면 대기, 한 아이라도 도와줘요면 긴급, 모두 괜찮아요면 안전, 그 밖은 응답대기다.
 * - 안전(P-03) 화면은 마지막 응답 뒤 30분(REPLIED_ALERT_HOLD_MS)이 지나거나 "확인했어요"를 누르면 대기(P-01)로 돌아간다.
 * - 스트림이 끊겨 다시 연결하는 동안에도 전에 받은 상태를 그대로 보여 주고 connectionNotice 로 알린다.
 */
export function useGuardianStatus() {
  const online = useOnlineStatus()
  const { query, status, failure, announcement, reconnect } =
    useGuardianAlerts()
  const alerts = query.data
  const alert = pickLatestGuardianAlert(alerts)
  const children = childStatusesOf(alert)
  const rawCard = cardKindOf(children)
  const holdEndsAt = safeHoldEndsAt(children)
  const dismissed = useDismissedAlert('guardian')
  const dismissSignature = safeDismissSignature(alert?.id ?? null, children)
  const isDismissed =
    dismissSignature !== null && dismissed === dismissSignature

  // 안전(P-03) 화면을 보여 주는 시간이 지나면 값을 바꿔 대기(P-01)로 돌아간다.
  const [holdTick, setHoldTick] = useState(0)
  const holding = useMemo(
    () => isSafeHolding(holdEndsAt),
    // holdTick 은 시간이 지난 뒤 다시 계산하려고 넣는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [holdEndsAt, holdTick],
  )
  useEffect(() => {
    if (holdEndsAt === null || !holding || isDismissed) return undefined
    const delay = Math.min(Math.max(holdEndsAt - Date.now(), 0), MAX_TIMEOUT_MS)
    const timer = window.setTimeout(() => setHoldTick((n) => n + 1), delay)
    return () => window.clearTimeout(timer)
    // holdTick 은 타이머가 조금 일찍 울려 아직 보여 줄 때 남은 시간만큼 다시 맞추려고 넣는다.
  }, [holdEndsAt, holding, isDismissed, holdTick])

  let mode: GuardianStatusMode
  if (alerts) {
    mode = rawCard === 'safe' && (!holding || isDismissed) ? 'idle' : rawCard
  } else if (
    query.isError ||
    status === 'stopped' ||
    (status === 'reconnecting' && failure !== null)
  ) {
    mode = 'error'
  } else mode = 'loading'

  let problem: GuardianStatusProblem = null
  if (query.error) problem = problemOf(query.error, online)
  else if (mode === 'error') {
    problem = !online || failure === 'network' ? 'offline' : 'error'
  } else if (!online || query.fetchStatus === 'paused') problem = 'offline'

  const { refetch } = query

  return {
    mode,
    /** StatusCard 제목과 설명. mode 가 loading, error 면 null 이다. */
    card: isCardMode(mode) ? cardText(mode, children) : null,
    /** 카드에 쓴 가장 최근 알림. 알림이 없거나 대기(P-01)로 돌아왔으면 null 이다. */
    alert: mode === 'idle' ? null : alert,
    /** 그 알림의 아이별 상태(아이 id 순). */
    children,
    /** 그 알림에 도와줘요라고 답한 아이와 위치(P-04 지도). 위치는 메모리의 Query 캐시에만 있다. */
    helpLocations: helpLocationsOf(children),
    /** 그 알림의 최근 기록(최신순). 대기(P-01)로 돌아왔으면 빈 배열이다. 문구는 recordText(record) 로 받는다. */
    records: mode === 'idle' ? [] : alertRecordsOf(alert),
    /** 받은 알림 전체(최근 7일, 최대 20건)의 기록(최신순). 기록 화면(P-05)이 쓴다. */
    history: guardianRecordsOf(alerts),
    /** 실시간 연결 상태(connecting, open, reconnecting, stopped). */
    connection: status,
    /** 연결 상태 안내 글. 보여 줄 것이 없으면 null 이다. */
    connectionNotice: connectionNotice(status, {
      online,
      hasData: alerts !== undefined,
    }),
    problem,
    /** 스트림으로 바뀐 상태. 문구는 announcementText(announcement) 로 받는다. */
    announcement,
    /** 안전(P-03) 화면을 닫고 평상시 대기(P-01)로 돌아간다. */
    dismiss: () => {
      if (dismissSignature !== null) dismissAlert('guardian', dismissSignature)
    },
    /** "다시 불러오기". 연결돼 있으면 조회를 다시 부르고, 아니면 스트림을 바로 다시 연다. */
    retry: () => {
      if (status === 'open') void refetch()
      else reconnect()
    },
  }
}
