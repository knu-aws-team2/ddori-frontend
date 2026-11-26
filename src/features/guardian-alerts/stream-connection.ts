import {
  readGuardianStreamEvent,
  type GuardianStreamEvent,
} from '@/entities/alert/guardian-events'
import { isApiError } from '@/shared/api/api-error'
import type { SseEvent } from '@/shared/api/sse-parser'

// 보호자 실시간 스트림을 열어 두고, 끊기면 다시 여는 연결 하나.
// React 와 떨어뜨려 두어 재연결 규칙을 가짜 타이머로 시험할 수 있게 한다.

/**
 * - connecting: 처음 여는 중(connected 를 아직 못 받음)
 * - open: connected 를 받았다
 * - reconnecting: 끊겨서 기다리거나 다시 여는 중
 * - stopped: 401, 403 이라 다시 열지 않는다
 */
export type StreamStatus = 'connecting' | 'open' | 'reconnecting' | 'stopped'

const RECONNECT_BASE_MS = 1_000
const RECONNECT_MAX_MS = 30_000
/** 여러 탭이 한꺼번에 다시 붙지 않도록 기다리는 시간을 ±20% 흔든다. */
const JITTER = 0.2

/** attempt 번째(0부터) 재연결까지 기다리는 시간. 1초부터 두 배씩, 최대 30초. random 은 0 이상 1 미만. */
export function reconnectDelay(attempt: number, random: number): number {
  const base = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** attempt)
  const jittered = base * (1 - JITTER + 2 * JITTER * random)
  return Math.round(Math.min(RECONNECT_MAX_MS, jittered))
}

/** 다시 열어도 결과가 같은 오류. 401 은 토큰이 지워져 로그인 화면으로 가고, 403 은 앱 공통 처리로 넘긴다. */
function isFatal(error: unknown): boolean {
  return isApiError(error) && (error.status === 401 || error.status === 403)
}

export type StreamConnectionOptions = {
  /** 스트림을 하나 연다. 서버가 끝내면 resolve, 오류면 reject 한다. */
  open: (
    signal: AbortSignal,
    onEvent: (event: SseEvent) => void,
  ) => Promise<void>
  onStatus: (status: StreamStatus) => void
  /** connected 를 받을 때마다(다시 연결했을 때도) 부른다. 여기서 초기 조회를 부른다. */
  onConnected: () => void
  /** connected 뒤에 받은 이벤트. */
  onEvent: (event: Exclude<GuardianStreamEvent, { type: 'connected' }>) => void
  /** 401, 403 으로 멈췄다. */
  onStop: (error: unknown) => void
  random?: () => number
}

/**
 * 연결을 시작하고, 멈추는 함수를 돌려준다. 멈추면 열린 요청을 끊고(AbortController) 기다리던 재연결도 지운다.
 * 멈춘 뒤에는 어떤 콜백도 부르지 않는다.
 */
export function startStreamConnection({
  open,
  onStatus,
  onConnected,
  onEvent,
  onStop,
  random = Math.random,
}: StreamConnectionOptions): () => void {
  const controller = new AbortController()
  const { signal } = controller
  let timer: ReturnType<typeof setTimeout> | undefined
  let attempt = 0

  const connect = async () => {
    timer = undefined
    let connected = false
    try {
      await open(signal, (raw) => {
        if (signal.aborted) return
        const event = readGuardianStreamEvent(raw)
        if (!event) return
        if (event.type === 'connected') {
          connected = true
          attempt = 0
          onStatus('open')
          onConnected()
          return
        }
        // connected 전의 이벤트는 버린다. connected 뒤의 조회가 채운다.
        if (connected) onEvent(event)
      })
    } catch (error) {
      if (signal.aborted) return
      if (isFatal(error)) {
        onStatus('stopped')
        onStop(error)
        return
      }
    }
    if (signal.aborted) return
    onStatus('reconnecting')
    const delay = reconnectDelay(attempt, random())
    attempt += 1
    timer = setTimeout(() => void connect(), delay)
  }

  onStatus('connecting')
  void connect()

  return () => {
    controller.abort()
    if (timer !== undefined) clearTimeout(timer)
    timer = undefined
  }
}
