import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  alertKeys,
  childAlertQuery,
  replyToAlert,
  type AlertReplyRequest,
  type ReplyLocation,
  type ReplyStatus,
  type SavedReply,
} from '@/entities/alert/api'
import type { LocalReply } from '@/features/child-alerts/current-alert'
import { findHelpLocation } from '@/features/child-alerts/help-location'
import {
  replyViewOf,
  type LocationNotice,
  type ReplyFailureReason,
  type ReplyView,
} from '@/features/child-alerts/reply-view'
import { getAccessToken, subscribeAccessToken } from '@/shared/api/access-token'
import { ErrorCode, hasErrorCode, isApiError } from '@/shared/api/api-error'

/** 응답이 이만큼 늦으면 아직 보내는 중이라고 따로 알린다. */
export const REPLY_SLOW_MS = 5_000
/** 응답이 이만큼 늦으면 요청을 끊고 못 보냈다고 알린다. 같은 값을 다시 보내도 안전하다. */
export const REPLY_TIMEOUT_MS = 15_000

type Job = {
  alertId: number
  status: ReplyStatus
  /** 있으면 먼저 보낸 HELP 에 위치를 붙여 다시 보내는 요청이다. */
  location?: ReplyLocation
  /** 누를 때의 토큰. 보내기 전에 바뀌었으면(로그아웃, 401, 다른 사용자) 보내지 않는다. */
  token: string | null
  /** 몇 번째 누름에서 나온 요청인지. */
  seq: number
  /** 누를 때의 "괜찮아요" 횟수. 위치 요청은 그 뒤 "괜찮아요"를 눌렀거나 알림이 바뀌었으면 보내지 않는다. */
  epoch: number
}

/** 알림 한 건에 대한 화면 상태. 알림이 바뀌면 처음 값으로 돌아간다. */
type UiState = {
  alertId: number | null
  /** 이 상태를 만든 때의 토큰. 다른 사용자의 토큰으로 바뀌면 이 상태는 버린다. */
  token: string | null
  /** 마지막에 누른 값. */
  pressed: ReplyStatus | null
  /** 보내는 중이거나 차례를 기다리는, 위치 없는 요청 수. */
  primaryWaiting: number
  /** 보내는 중이거나 차례를 기다리는, 위치를 붙인 요청 수. */
  followUpWaiting: number
  slow: boolean
  failure: { status: ReplyStatus; reason: ReplyFailureReason } | null
  locating: boolean
  locationNotice: LocationNotice | null
}

function initialUi(alertId: number | null, token: string | null): UiState {
  return {
    alertId,
    token,
    pressed: null,
    primaryWaiting: 0,
    followUpWaiting: 0,
    slow: false,
    failure: null,
    locating: false,
    locationNotice: null,
  }
}

// 응답 요청은 앱(QueryClient) 하나에서 한 줄로 세워 하나씩 보낸다.
// 화면을 나갔다 다시 열어 새 훅이 생겨도 앞서 누른 요청 뒤에 보내서 마지막에 누른 값이 남는다.
const queues = new WeakMap<QueryClient, Promise<void>>()

function enqueue(client: QueryClient, task: () => Promise<void>): void {
  const tail = queues.get(client) ?? Promise.resolve()
  queues.set(
    client,
    tail.then(task).catch(() => undefined),
  )
}

function failureReason(error: unknown, timedOut: boolean): ReplyFailureReason {
  if (hasErrorCode(error, ErrorCode.ALERT_NOT_FOUND)) return 'notFound'
  if (timedOut) return 'timeout'
  if (isApiError(error) && error.kind === 'network') return 'offline'
  if (!navigator.onLine) return 'offline'
  return 'general'
}

/**
 * 알림 한 건에 "괜찮아요"(SAFE), "도와줘요"(HELP)로 답한다. saved 는 서버가 저장한 응답(상세의 myReply.status)이다.
 * - 요청은 누른 순서대로 하나씩 보낸다. 자동으로 다시 보내거나 오프라인 큐에 쌓지 않는다.
 * - 같은 값을 보내는 중이거나 이미 저장된 값을 다시 누르면 보내지 않는다.
 * - "도와줘요"는 위치를 기다리지 않고 먼저 보낸다. 그때만 위치를 한 번 찾고(권한도 이때 묻는다), 찾으면 위치를 붙여 다시 보낸다.
 *   위치를 찾는 사이 "괜찮아요"를 누르거나 다른 알림으로 바뀌면 찾은 위치는 버린다.
 * - 보낸 값은 서버가 200 을 준 뒤 상세 캐시의 myReply 에 status, respondedAt 만 넣는다.
 * - 위치는 이 훅의 지역 변수와 보내는 요청에만 있고, 요청이 끝나면 mutation 을 바로 지운다. 로그, URL, 저장소에 남기지 않는다.
 * - view 는 화면이 그대로 쓰는 응답 상태다(reply-view.ts).
 */
export function useAlertReply(
  alertId: number | null,
  savedFromServer: ReplyStatus | null,
): {
  view: ReplyView
  press: (status: ReplyStatus) => void
  /** view 가 error 이고 canRetry 일 때 누른 값을 다시 보낸다. */
  retry: () => void
  /** view 가 helpLocationFailed 일 때 위치를 다시 찾아 보낸다. */
  retryLocation: () => void
  /** 이 화면에서 방금 저장된 응답. 응답 뒤 화면을 보여 주는 시간을 기기 시계로 세는 데 쓴다. */
  localReply: LocalReply | null
} {
  const queryClient = useQueryClient()
  const { mutateAsync, reset } = useMutation({
    mutationFn: (variables: {
      alertId: number
      body: AlertReplyRequest
      signal: AbortSignal
    }): Promise<SavedReply> =>
      replyToAlert(variables.alertId, variables.body, variables.signal),
    // 위치가 담긴 요청 값이 mutation 캐시에 남지 않게 한다.
    gcTime: 0,
    networkMode: 'always',
    retry: false,
  })

  // 같은 화면이 열린 채 다른 아이의 토큰으로 바뀌면(다른 탭의 로그인) 앞 아이의 상태를 쓰지 않는다.
  const token = useSyncExternalStore(subscribeAccessToken, getAccessToken)
  const [rawUi, setRawUi] = useState(() => initialUi(alertId, token))
  const ui =
    rawUi.alertId === alertId && rawUi.token === token
      ? rawUi
      : initialUi(alertId, token)
  // 상세를 못 불러와 캐시에 myReply 를 넣을 수 없을 때도 방금 저장된 값을 보여 주려고 이 훅이 따로 기억한다.
  const [localSaved, setLocalSaved] = useState<{
    alertId: number
    token: string | null
    status: ReplyStatus
    respondedAt: string | undefined
    savedAt: number
  } | null>(null)
  const saved =
    savedFromServer ??
    (localSaved !== null &&
    localSaved.alertId === alertId &&
    localSaved.token === token
      ? localSaved.status
      : null)

  const currentAlertId = useRef(alertId)
  const latest = useRef<{
    seq: number
    status: ReplyStatus | null
    /** 마지막 누름의 요청이 아직 끝나지 않았다. */
    pending: boolean
  }>({ seq: 0, status: null, pending: false })
  const epoch = useRef(0)
  /** 위치를 찾는 중이면 그때의 epoch. */
  const locatingEpoch = useRef<number | null>(null)
  const disposed = useRef(false)

  useEffect(() => {
    disposed.current = false
    return () => {
      disposed.current = true
    }
  }, [])

  // 다른 알림으로 바뀌면 앞 알림의 누름과 찾던 위치를 버린다. 이미 보낸 요청은 끊지 않는다.
  useEffect(() => {
    if (currentAlertId.current === alertId) return
    currentAlertId.current = alertId
    latest.current = {
      seq: latest.current.seq + 1,
      status: null,
      pending: false,
    }
    epoch.current += 1
    locatingEpoch.current = null
  }, [alertId])

  /** 지금 보고 있는 알림의 화면 상태만 바꾼다. 앞 알림의 요청이 늦게 끝나도 새 알림 화면을 바꾸지 않는다. */
  const update = useCallback(
    (target: number, change: (state: UiState) => UiState) => {
      const now = getAccessToken()
      setRawUi((previous) => {
        if (previous.alertId === target && previous.token === now) {
          return change(previous)
        }
        if (currentAlertId.current === target) {
          return change(initialUi(target, now))
        }
        return previous
      })
    },
    [],
  )

  const saveToCache = useCallback(
    async (target: number, reply: SavedReply) => {
      const { queryKey } = childAlertQuery(target)
      // 보내기 전에 시작한 상세 조회(폴링)의 옛 myReply 가 덮어쓰지 않게 먼저 멈춘다.
      await queryClient.cancelQueries({ queryKey, exact: true })
      queryClient.setQueryData(queryKey, (old) =>
        old
          ? {
              ...old,
              myReply: {
                alertId: target,
                status: reply.status,
                respondedAt: reply.respondedAt,
              },
            }
          : old,
      )
    },
    [queryClient],
  )

  const send = useCallback(
    async (job: Job) => {
      const followUp = job.location !== undefined
      if (getAccessToken() !== job.token) return
      if (followUp && job.epoch !== epoch.current) return

      const controller = new AbortController()
      let timedOut = false
      const slowTimer = window.setTimeout(
        () => update(job.alertId, (state) => ({ ...state, slow: true })),
        REPLY_SLOW_MS,
      )
      const timeoutTimer = window.setTimeout(() => {
        timedOut = true
        controller.abort()
      }, REPLY_TIMEOUT_MS)
      const body: AlertReplyRequest = followUp
        ? { status: job.status, location: job.location }
        : { status: job.status }
      try {
        const reply = await mutateAsync({
          alertId: job.alertId,
          body,
          signal: controller.signal,
        })
        if (getAccessToken() !== job.token) return
        await saveToCache(job.alertId, reply)
        setLocalSaved({
          alertId: job.alertId,
          token: job.token,
          status: reply.status ?? job.status,
          respondedAt: reply.respondedAt,
          savedAt: Date.now(),
        })
        if (job.seq === latest.current.seq) {
          update(job.alertId, (state) => ({
            ...state,
            failure: null,
            locationNotice: followUp ? null : state.locationNotice,
          }))
        }
      } catch (error) {
        if (getAccessToken() !== job.token) return
        const reason = failureReason(error, timedOut)
        if (reason === 'notFound') {
          // 사라진 알림이 목록에 남아 있지 않게 바로 다시 부른다.
          void queryClient.invalidateQueries({
            queryKey: alertKeys.childList(),
            refetchType: 'all',
          })
          update(job.alertId, (state) => ({
            ...state,
            failure: { status: job.status, reason },
          }))
        } else if (job.seq !== latest.current.seq) {
          // 그 뒤에 다시 눌렀으면 그 결과를 보여 준다.
        } else if (followUp) {
          // 먼저 보낸 HELP 는 남아 있다. 위치만 못 보냈다고 알린다.
          update(job.alertId, (state) => ({
            ...state,
            locationNotice: 'notSent',
          }))
        } else {
          update(job.alertId, (state) => ({
            ...state,
            failure: { status: job.status, reason },
          }))
        }
      } finally {
        window.clearTimeout(slowTimer)
        window.clearTimeout(timeoutTimer)
        update(job.alertId, (state) => ({ ...state, slow: false }))
        // 요청 값(위치 포함)이 mutation 캐시에 남지 않게 바로 지운다.
        reset()
      }
    },
    [mutateAsync, queryClient, reset, saveToCache, update],
  )

  const schedule = useCallback(
    (job: Job) => {
      const followUp = job.location !== undefined
      const count = (state: UiState, delta: number): UiState =>
        followUp
          ? {
              ...state,
              followUpWaiting: Math.max(0, state.followUpWaiting + delta),
            }
          : {
              ...state,
              primaryWaiting: Math.max(0, state.primaryWaiting + delta),
            }
      update(job.alertId, (state) => count(state, 1))
      enqueue(queryClient, async () => {
        try {
          await send(job)
        } finally {
          if (!followUp && job.seq === latest.current.seq) {
            latest.current = { ...latest.current, pending: false }
          }
          update(job.alertId, (state) => count(state, -1))
        }
      })
    },
    [queryClient, send, update],
  )

  const locate = useCallback(
    (token: string | null, target: number) => {
      // 이미 찾는 중이면 그 결과를 쓴다.
      if (locatingEpoch.current === epoch.current) return
      const myEpoch = epoch.current
      locatingEpoch.current = myEpoch
      update(target, (state) => ({
        ...state,
        locating: true,
        locationNotice: null,
      }))
      void findHelpLocation().then((location) => {
        if (locatingEpoch.current === myEpoch) {
          locatingEpoch.current = null
          update(target, (state) => ({ ...state, locating: false }))
        }
        if (disposed.current) return
        if (myEpoch !== epoch.current || latest.current.status !== 'HELP') {
          return
        }
        if (!location) {
          update(target, (state) => ({
            ...state,
            locationNotice: 'unavailable',
          }))
          return
        }
        schedule({
          alertId: target,
          status: 'HELP',
          location,
          token,
          seq: latest.current.seq,
          epoch: myEpoch,
        })
      })
    },
    [schedule, update],
  )

  const submit = useCallback(
    (status: ReplyStatus, force: boolean) => {
      if (alertId === null) return
      const last = latest.current
      // 같은 값을 보내는 중이면 실패 뒤에 빠르게 연달아 눌러도 다시 보내지 않는다.
      if (last.pending && last.status === status) return
      // 이미 저장된 값은 다시 보내지 않는다. 실패 뒤 다시 보낼 때(force)는 보낸다.
      if (!force && !last.pending && saved === status) return
      const seq = last.seq + 1
      latest.current = { seq, status, pending: true }
      const token = getAccessToken()
      update(alertId, (state) => ({ ...state, pressed: status, failure: null }))
      if (status === 'SAFE') {
        // 찾고 있던 위치는 버린다.
        epoch.current += 1
        locatingEpoch.current = null
        update(alertId, (state) => ({
          ...state,
          locating: false,
          locationNotice: null,
        }))
      }
      schedule({ alertId, status, token, seq, epoch: epoch.current })
      if (status === 'HELP') locate(token, alertId)
    },
    [alertId, locate, saved, schedule, update],
  )

  const { failure } = ui
  const press = useCallback(
    (status: ReplyStatus) => submit(status, failure !== null),
    [failure, submit],
  )

  const retry = useCallback(() => {
    if (failure && failure.reason !== 'notFound') submit(failure.status, true)
  }, [failure, submit])

  const canRetryLocation =
    saved === 'HELP' &&
    ui.locationNotice !== null &&
    !ui.locating &&
    ui.followUpWaiting === 0
  const retryLocation = useCallback(() => {
    if (alertId === null || !canRetryLocation) return
    locate(getAccessToken(), alertId)
  }, [alertId, canRetryLocation, locate])

  return {
    view: replyViewOf({
      saved,
      sending: ui.primaryWaiting > 0 ? ui.pressed : null,
      slow: ui.slow,
      sendingLocation: ui.locating || ui.followUpWaiting > 0,
      locationNotice: ui.locationNotice,
      failure: ui.failure,
    }),
    press,
    retry,
    retryLocation,
    localReply:
      localSaved !== null &&
      localSaved.alertId === alertId &&
      localSaved.token === token &&
      localSaved.respondedAt !== undefined
        ? { respondedAt: localSaved.respondedAt, savedAt: localSaved.savedAt }
        : null,
  }
}
