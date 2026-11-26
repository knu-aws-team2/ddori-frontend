import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, useSyncExternalStore } from 'react'
import {
  alertKeys,
  fetchGuardianAlerts,
  GUARDIAN_EVENTS_PATH,
  type GuardianAlert,
} from '@/entities/alert/api'
import { decodeAccessToken } from '@/entities/session'
import {
  applyAlertReceived,
  applyNoResponse,
  applyReplyChanged,
  mergeSnapshot,
  type StatusChange,
} from '@/features/guardian-alerts/merge'
import {
  startStreamConnection,
  type StreamStatus,
} from '@/features/guardian-alerts/stream-connection'
import { getAccessToken, subscribeAccessToken } from '@/shared/api/access-token'
import { isApiError } from '@/shared/api/api-error'
import { reportApiError } from '@/shared/api/api-error-events'
import { readEventStream } from '@/shared/api/event-stream'

/** 읽기 프로그램에 알릴 상태 변화. id 는 같은 글이 다시 와도 새 알림으로 그리기 위한 값이다. */
export type Announcement = StatusChange & { id: number }

/**
 * 마지막으로 스트림을 못 연 이유. connected 를 받으면 null 로 돌아간다.
 * - network: 서버에 닿지 못했거나 읽는 중에 끊겼다.
 * - other: 서버가 오류로 답했거나 스트림이 아닌 응답이 왔다.
 */
export type StreamFailure = 'network' | 'other' | null

type Connection = {
  token: string | null
  status: StreamStatus
  /** 이 토큰으로 connected 를 한 번이라도 받았다. 받은 뒤에만 조회를 부른다. */
  connected: boolean
  failure: StreamFailure
}

const initialConnection = (token: string | null): Connection => ({
  token,
  status: 'connecting',
  connected: false,
  failure: null,
})

let nextAnnouncementId = 1

/**
 * 보호자 알림과 아이 응답 상태(GET /api/guardians/me/alerts)를 실시간 스트림(GET /api/guardians/me/events)으로 고쳐 가며 준다.
 * - 스트림을 먼저 열고, connected 를 받은 뒤 초기 조회를 부른다. 다시 연결할 때도 connected 뒤에 다시 부른다.
 * - 스트림 이벤트는 Query 캐시의 해당 (알림, 아이)에 합친다(merge.ts). 캐시에 없는 알림이나 아이면 조회를 다시 부른다.
 *   새 재난 알림(alert-received)은 캐시에 없는 알림이라 조회를 다시 불러, 아이가 응답하기 전에도 바로 응답대기(P-02)로 바뀐다.
 * - 끊기면 1초부터 두 배씩 최대 30초 기다려 다시 연다(stream-connection.ts). 401, 403 이면 멈춘다.
 *   401 은 토큰이 지워져 로그인 화면으로 가고, 403 은 앱 공통 처리(app/RootLayout)로 넘긴다.
 * - 토큰이 바뀌거나(로그아웃, 다른 계정) 화면을 떠나면 스트림을 끊는다. StrictMode 에서 두 번 붙여도 열린 스트림은 하나다.
 * - 끊은 뒤에는 상태를 바꾸지 않는다(언마운트 뒤 setState 없음).
 */
export function useGuardianAlerts() {
  const queryClient = useQueryClient()
  const token = useSyncExternalStore(
    subscribeAccessToken,
    getAccessToken,
    () => null,
  )
  const isGuardian = decodeAccessToken(token)?.role === 'GUARDIAN'
  // 토큰마다 따로 둔다. 토큰이 바뀌면 처음 상태(연결 중, 조회 전)부터 다시 시작한다.
  const [connection, setConnection] = useState<Connection>(() =>
    initialConnection(null),
  )
  const [announcement, setAnnouncement] = useState<{
    token: string | null
    value: Announcement
  } | null>(null)
  // 값을 올리면 기다리지 않고 스트림을 바로 다시 연다("다시 불러오기").
  const [restartCount, setRestartCount] = useState(0)
  const current =
    connection.token === token ? connection : initialConnection(token)

  const queryKey = alertKeys.guardianList()
  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) =>
      mergeSnapshot(
        queryClient.getQueryData<GuardianAlert[]>(queryKey),
        await fetchGuardianAlerts(signal),
      ),
    // 스트림이 connected 를 준 뒤에만 부른다. 그 사이 온 응답을 놓치지 않게 한다.
    enabled: isGuardian && current.connected,
  })

  useEffect(() => {
    if (!token || !isGuardian) return undefined
    const key = alertKeys.guardianList()
    const refetch = () => void queryClient.invalidateQueries({ queryKey: key })
    const update = (change: (previous: Connection) => Partial<Connection>) =>
      setConnection((previous) => {
        const base =
          previous.token === token ? previous : initialConnection(token)
        return { ...base, ...change(base) }
      })

    return startStreamConnection({
      open: async (signal, onEvent) => {
        try {
          await readEventStream(GUARDIAN_EVENTS_PATH, { signal, onEvent })
        } catch (error) {
          // 끊은 뒤(화면을 떠남, 토큰 바뀜)에는 상태를 바꾸지 않는다.
          if (!signal.aborted) {
            const failure: StreamFailure =
              isApiError(error) && error.kind === 'network'
                ? 'network'
                : 'other'
            update(() => ({ failure }))
          }
          throw error
        }
      },
      onStatus: (status) => update(() => ({ status })),
      onConnected: () => {
        update(() => ({ status: 'open', connected: true, failure: null }))
        // 처음에는 enabled 가 바뀌며 부른다. 다시 연결했으면 여기서 다시 부른다.
        refetch()
      },
      onEvent: (event) => {
        const cached = queryClient.getQueryData<GuardianAlert[]>(key)
        if (!cached) {
          refetch()
          return
        }
        const result =
          event.type === 'alert-received'
            ? applyAlertReceived(cached, event.data)
            : event.type === 'reply-changed'
              ? applyReplyChanged(cached, event.data)
              : applyNoResponse(cached, event.data)
        if (result.kind === 'unknown') {
          refetch()
          return
        }
        if (result.kind === 'ignored') return
        queryClient.setQueryData(key, result.alerts)
        if (result.change) {
          setAnnouncement({
            token,
            value: { ...result.change, id: nextAnnouncementId++ },
          })
        }
      },
      onStop: (error) => {
        // 401 은 요청에 쓴 토큰을 이미 지웠다(경로 보호가 로그인 화면으로 보낸다). 403 은 앱 공통 처리로 넘긴다.
        if (isApiError(error) && error.status === 403) reportApiError(error)
      },
    })
  }, [token, isGuardian, queryClient, restartCount])

  return {
    query,
    status: current.status,
    failure: current.failure,
    announcement:
      announcement && announcement.token === token ? announcement.value : null,
    /** 기다리던 재연결을 지우고 스트림을 바로 다시 연다. connected 를 받으면 조회도 다시 부른다. */
    reconnect: () => setRestartCount((count) => count + 1),
  }
}
