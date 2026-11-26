import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  reconnectDelay,
  startStreamConnection,
  type StreamConnectionOptions,
  type StreamStatus,
} from '@/features/guardian-alerts/stream-connection'
import { ApiError } from '@/shared/api/api-error'
import type { SseEvent } from '@/shared/api/sse-parser'

const CONNECTED: SseEvent = { event: 'connected', data: '{}' }

type Attempt = {
  signal: AbortSignal
  emit: (event: SseEvent) => void
  end: () => void
  fail: (error: unknown) => void
}

/** open 을 부를 때마다 Attempt 를 남겨, 테스트가 이벤트, 끝, 오류를 정한다. */
function setup(overrides: Partial<StreamConnectionOptions> = {}) {
  const attempts: Attempt[] = []
  const statuses: StreamStatus[] = []
  const onConnected = vi.fn()
  const onEvent = vi.fn()
  const onStop = vi.fn()
  const stop = startStreamConnection({
    open: (signal, emit) =>
      new Promise<void>((resolve, reject) => {
        attempts.push({ signal, emit, end: resolve, fail: reject })
      }),
    onStatus: (status) => statuses.push(status),
    onConnected,
    onEvent,
    onStop,
    // 흔들림 없이 가운데 값.
    random: () => 0.5,
    ...overrides,
  })
  return { attempts, statuses, onConnected, onEvent, onStop, stop }
}

const last = <T>(list: T[]): T => list[list.length - 1]!

describe('재연결 대기 시간', () => {
  it('1초부터 두 배씩 늘고 30초를 넘지 않는다', () => {
    expect(
      [0, 1, 2, 3, 4, 5, 6, 10].map((n) => reconnectDelay(n, 0.5)),
    ).toEqual([1_000, 2_000, 4_000, 8_000, 16_000, 30_000, 30_000, 30_000])
  })

  it('±20% 흔들리되 30초를 넘지 않는다', () => {
    expect(reconnectDelay(0, 0)).toBe(800)
    expect(reconnectDelay(0, 0.999)).toBe(1_200)
    expect(reconnectDelay(20, 0.999)).toBe(30_000)
  })
})

describe('스트림 연결', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('connected 를 받으면 열림으로 바꾸고 onConnected 를 부른다. 그 뒤 이벤트만 넘긴다', async () => {
    const { attempts, statuses, onConnected, onEvent, stop } = setup()
    expect(statuses).toEqual(['connecting'])
    const attempt = attempts[0]!
    // connected 전의 이벤트는 버린다.
    attempt.emit({ event: 'no-response', data: '{}' })
    attempt.emit(CONNECTED)
    expect(last(statuses)).toBe('open')
    expect(onConnected).toHaveBeenCalledTimes(1)
    attempt.emit({
      event: 'no-response',
      data: JSON.stringify({
        alertId: 1,
        childId: 2,
        remindCount: 1,
        remindedAt: '2026-11-25T03:20:00Z',
      }),
    })
    expect(onEvent).toHaveBeenCalledTimes(1)
    expect(onEvent.mock.calls[0]![0]).toMatchObject({ type: 'no-response' })
    stop()
  })

  it('끊기면 1초, 2초, 4초 뒤에 다시 열고, connected 를 받으면 다시 1초부터다', async () => {
    const { attempts, statuses, onConnected, stop } = setup()

    attempts[0]!.fail(new ApiError({ kind: 'network' }))
    await vi.advanceTimersByTimeAsync(0)
    expect(last(statuses)).toBe('reconnecting')
    await vi.advanceTimersByTimeAsync(999)
    expect(attempts).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(attempts).toHaveLength(2)

    attempts[1]!.fail(new ApiError({ kind: 'problem', status: 500 }))
    await vi.advanceTimersByTimeAsync(1_999)
    expect(attempts).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(1)
    expect(attempts).toHaveLength(3)

    // 서버가 정상으로 끝내도(30분) 다시 연다.
    attempts[2]!.end()
    await vi.advanceTimersByTimeAsync(3_999)
    expect(attempts).toHaveLength(3)
    await vi.advanceTimersByTimeAsync(1)
    expect(attempts).toHaveLength(4)

    attempts[3]!.emit(CONNECTED)
    expect(onConnected).toHaveBeenCalledTimes(1)
    attempts[3]!.end()
    await vi.advanceTimersByTimeAsync(1_000)
    expect(attempts).toHaveLength(5)
    attempts[4]!.emit(CONNECTED)
    // 다시 연결할 때마다 onConnected(초기 조회)를 부른다.
    expect(onConnected).toHaveBeenCalledTimes(2)
    stop()
  })

  it('30초보다 오래 기다리지 않는다', async () => {
    const { attempts, stop } = setup()
    for (let i = 0; i < 8; i += 1) {
      last(attempts).fail(new ApiError({ kind: 'network' }))
      await vi.advanceTimersByTimeAsync(30_000)
      expect(attempts).toHaveLength(i + 2)
    }
    stop()
  })

  it.each([
    [401, 'UNAUTHORIZED'],
    [403, 'FORBIDDEN'],
  ])('%i 이면 멈추고 다시 열지 않는다', async (status, code) => {
    const { attempts, statuses, onStop } = setup()
    const error = new ApiError({ kind: 'problem', status, code })
    attempts[0]!.fail(error)
    await vi.advanceTimersByTimeAsync(0)
    expect(last(statuses)).toBe('stopped')
    expect(onStop).toHaveBeenCalledWith(error)
    await vi.advanceTimersByTimeAsync(120_000)
    expect(attempts).toHaveLength(1)
  })

  it('멈추면 열린 요청을 끊고 기다리던 재연결도 지운다. 그 뒤로는 콜백을 부르지 않는다', async () => {
    const { attempts, statuses, onConnected, stop } = setup()
    attempts[0]!.fail(new ApiError({ kind: 'network' }))
    await vi.advanceTimersByTimeAsync(0)
    const statusCount = statuses.length
    stop()
    expect(attempts[0]!.signal.aborted).toBe(true)
    expect(vi.getTimerCount()).toBe(0)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(attempts).toHaveLength(1)

    // 열린 요청이 있을 때 멈춰도 같다.
    const second = setup()
    second.stop()
    expect(second.attempts[0]!.signal.aborted).toBe(true)
    second.attempts[0]!.emit(CONNECTED)
    second.attempts[0]!.fail(new DOMException('Aborted', 'AbortError'))
    await vi.advanceTimersByTimeAsync(60_000)
    expect(second.attempts).toHaveLength(1)
    expect(second.onConnected).not.toHaveBeenCalled()
    expect(onConnected).not.toHaveBeenCalled()
    expect(statuses).toHaveLength(statusCount)
  })
})
