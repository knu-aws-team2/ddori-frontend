import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query'
import {
  act,
  renderHook,
  waitFor,
  type RenderHookResult,
} from '@testing-library/react'
import { delay, HttpResponse } from 'msw'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { alertKeys, childAlertVoiceQuery } from '@/entities/alert/api'
import { useAlertVoice } from '@/features/child-alerts/use-alert-voice'
import { setVoiceEnvironment } from '@/features/child-alerts/voice-environment'
import { problem } from '@/mocks/auth'
import { childVoiceHandler } from '@/mocks/handlers'
import { server } from '@/mocks/node'
import { childToken } from '@/mocks/token'
import {
  createFakeVoiceEnvironment,
  type FakeVoiceEnvironment,
} from '@/mocks/voice-environment'
import { mp3Response } from '@/mocks/voice'
import { setAccessToken } from '@/shared/api/access-token'
import { createQueryClient } from '@/shared/lib/query-client'

// 아이 10 이 받는 알림.
const ALERT_ID = 3
const TEXT = '비가 많이 와요. 집 안에 있어요.'

let fake: FakeVoiceEnvironment
let clients: QueryClient[] = []

function wrapper({ children }: { children: ReactNode }) {
  const client = createQueryClient()
  clients.push(client)
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

function setup(options: { speechSupported?: boolean } = {}) {
  fake = createFakeVoiceEnvironment(options)
  setVoiceEnvironment(fake)
}

function counted(reply: () => Response | Promise<Response>) {
  const counter = { count: 0 }
  server.use(
    childVoiceHandler(() => {
      counter.count += 1
      return reply()
    }),
  )
  return counter
}

// 훅과 같은 렌더에서 음성 쿼리 상태(fetch)도 읽어, 고정 시간 대신 "응답이 반영됐다"를 기다린다.
function renderVoice(text = TEXT) {
  return renderHook(
    ({ t }) => ({
      ...useAlertVoice(ALERT_ID, t),
      fetch: useQuery(childAlertVoiceQuery(ALERT_ID, t)).status,
    }),
    { wrapper, initialProps: { t: text } },
  )
}

type VoiceView = RenderHookResult<
  ReturnType<typeof useAlertVoice> & { fetch: string },
  { t: string }
>['result']

/** 음성 응답(성공이든 실패든)이 훅에 반영될 때까지 기다린다. */
const settled = (result: VoiceView) =>
  waitFor(() => expect(result.current.fetch).not.toBe('pending'))

const playbacks = () =>
  fake.calls.filter((c) => c.kind === 'blob' || c.kind === 'speak')

beforeEach(() => {
  setAccessToken(childToken(10))
  setup()
})

afterEach(() => {
  setVoiceEnvironment(null)
  for (const client of clients) client.clear()
  clients = []
})

describe('useAlertVoice', () => {
  it('받아 둔 음성이 있으면 누르는 순간 blob 을 재생하고, 끝나면 다시 듣기가 된다', async () => {
    counted(() => mp3Response())
    const { result } = renderVoice()
    expect(result.current.state).toBe('listen')
    await settled(result)

    act(() => result.current.press())

    expect(playbacks()).toEqual([expect.objectContaining({ kind: 'blob' })])
    expect(result.current.state).toBe('playing')

    act(() => fake.finish())
    expect(result.current.state).toBe('replay')
  })

  it.each([
    ['503', () => problem(503, 'VOICE_UNAVAILABLE', '음성을 만들 수 없어요.')],
    [
      '502',
      () => problem(502, 'VOICE_SYNTHESIS_FAILED', '음성을 만들 수 없어요.'),
    ],
    ['500', () => problem(500, 'INTERNAL_ERROR', '잠시 뒤에 다시 해 주세요.')],
    ['네트워크 오류', () => HttpResponse.error()],
  ])('%s 이면 브라우저 음성으로 읽는다', async (_name, reply) => {
    counted(reply)
    const { result } = renderVoice()
    await settled(result)

    act(() => result.current.press())

    expect(playbacks()).toEqual([{ kind: 'speak', text: TEXT }])
    expect(result.current.state).toBe('playing')
  })

  it('503 이고 브라우저 음성도 없으면 숨긴다', async () => {
    setup({ speechSupported: false })
    counted(() => problem(503, 'VOICE_UNAVAILABLE', '음성을 만들 수 없어요.'))
    const { result } = renderVoice()

    await waitFor(() => expect(result.current.state).toBe('hidden'))
  })

  it.each([
    ['404', () => problem(404, 'ALERT_NOT_FOUND', '알림이 없어요.')],
    ['403', () => problem(403, 'FORBIDDEN', '볼 수 없어요.')],
  ])('%s 면 브라우저 음성이 있어도 숨긴다', async (_name, reply) => {
    counted(reply)
    const { result } = renderVoice()

    await waitFor(() => expect(result.current.state).toBe('hidden'))
  })

  it('음성 요청은 실패해도 다시 부르지 않는다', async () => {
    // 다시 부르면(기본 재시도는 1초 뒤) 재시도가 끝날 때까지 쿼리가 오류 상태가 되지 않는다.
    const counter = counted(() =>
      problem(503, 'VOICE_UNAVAILABLE', '음성을 만들 수 없어요.'),
    )
    const { result } = renderVoice()

    await waitFor(() =>
      expect(
        clients[0]!.getQueryState(alertKeys.childVoice(ALERT_ID, TEXT))?.status,
      ).toBe('error'),
    )
    expect(counter.count).toBe(1)
    expect(result.current.state).toBe('listen')
  })

  it('받는 중에 누르면 준비 중이 되고, 응답이 오면 바로 재생한다', async () => {
    counted(async () => {
      await delay(300)
      return mp3Response()
    })
    const { result } = renderVoice()

    act(() => result.current.press())
    expect(result.current.state).toBe('preparing')
    expect(playbacks()).toEqual([])

    await waitFor(() => expect(result.current.state).toBe('playing'))
    expect(playbacks()).toEqual([expect.objectContaining({ kind: 'blob' })])
  })

  it('받는 중에 누르면 누른 자리에서 브라우저 음성을 풀어 둔다(iOS)', () => {
    counted(async () => {
      await delay(300)
      return mp3Response()
    })
    const { result } = renderVoice()

    act(() => result.current.press())

    expect(fake.calls).toEqual([{ kind: 'unlock' }])
  })

  it('받아 둔 결과가 있을 때 누르면 풀어 두지 않고 바로 읽는다', async () => {
    counted(() => problem(503, 'VOICE_UNAVAILABLE', '음성을 만들 수 없어요.'))
    const { result } = renderVoice()
    await settled(result)

    act(() => result.current.press())

    expect(fake.calls).toEqual([{ kind: 'speak', text: TEXT }])
  })

  it('받는 중에 눌렀는데 실패하면 브라우저 음성으로 읽는다', async () => {
    counted(async () => {
      await delay(100)
      return problem(503, 'VOICE_UNAVAILABLE', '음성을 만들 수 없어요.')
    })
    const { result } = renderVoice()

    act(() => result.current.press())
    await waitFor(() => expect(result.current.state).toBe('playing'))

    expect(playbacks()).toEqual([{ kind: 'speak', text: TEXT }])
  })

  it('받는 중에 누른 뒤 음성 재생이 거절되면 숨기지 않고 다시 누를 수 있다', async () => {
    counted(async () => {
      await delay(100)
      return mp3Response()
    })
    const { result } = renderVoice()

    act(() => result.current.press())
    await waitFor(() => expect(playbacks()).toHaveLength(1))
    expect(playbacks()[0]).toMatchObject({ kind: 'blob' })

    act(() => fake.fail())

    expect(result.current.state).toBe('listen')
    expect(playbacks()).toHaveLength(1)

    act(() => result.current.press())

    expect(playbacks()).toHaveLength(2)
    expect(playbacks()[1]).toMatchObject({ kind: 'blob' })
  })

  it('받는 중에 누른 뒤 브라우저 음성이 거절되어도 숨기지 않고 다시 누를 수 있다', async () => {
    counted(async () => {
      await delay(100)
      return problem(503, 'VOICE_UNAVAILABLE', '음성을 만들 수 없어요.')
    })
    const { result } = renderVoice()

    act(() => result.current.press())
    await waitFor(() => expect(playbacks()).toHaveLength(1))
    expect(playbacks()[0]).toEqual({ kind: 'speak', text: TEXT })

    act(() => fake.fail())

    expect(result.current.state).toBe('listen')

    act(() => result.current.press())

    expect(playbacks()).toHaveLength(2)
    expect(playbacks()[1]).toEqual({ kind: 'speak', text: TEXT })
  })

  it('재생 중에 문장이 바뀌면 멈추고 새 문장을 새로 받는다', async () => {
    const counter = counted(() => mp3Response())
    const { result, rerender } = renderVoice()
    await settled(result)
    act(() => result.current.press())
    expect(result.current.state).toBe('playing')

    rerender({ t: '바람이 세게 불어요.' })

    expect(fake.calls).toContainEqual({ kind: 'stop' })
    expect(result.current.state).toBe('listen')
    await waitFor(() => expect(counter.count).toBe(2))
  })

  it('받는 중에 누르고 화면을 떠나면 응답이 와도 재생하지 않는다', async () => {
    counted(async () => {
      await delay(150)
      return mp3Response()
    })
    const { result, unmount } = renderVoice()
    act(() => result.current.press())

    unmount()
    expect(fake.calls).toContainEqual({ kind: 'stop' })
    await act(() => delay(400))

    expect(playbacks()).toEqual([])
  })

  it('재생 중에 또 누르면 처음부터 다시 재생한다', async () => {
    counted(() => mp3Response())
    const { result } = renderVoice()
    await settled(result)

    act(() => result.current.press())
    expect(result.current.state).toBe('playing')
    act(() => result.current.press())
    expect(result.current.state).toBe('playing')
    act(() => result.current.press())
    expect(result.current.state).toBe('playing')

    expect(playbacks()).toHaveLength(3)
  })

  it('받아 둔 음성 재생이 실패하면 같은 문장을 브라우저 음성으로 읽는다', async () => {
    counted(() => mp3Response())
    const { result } = renderVoice()
    await settled(result)
    act(() => result.current.press())

    act(() => fake.fail())

    expect(playbacks()).toEqual([
      expect.objectContaining({ kind: 'blob' }),
      { kind: 'speak', text: TEXT },
    ])
    expect(result.current.state).toBe('playing')
  })

  it('받아 둔 음성이 한 번 실패하면 다시 들을 때도 브라우저 음성으로 읽는다', async () => {
    counted(() => mp3Response())
    const { result } = renderVoice()
    await settled(result)
    act(() => result.current.press())
    act(() => fake.fail())
    act(() => fake.finish())
    expect(result.current.state).toBe('replay')

    act(() => result.current.press())

    expect(playbacks().at(-1)).toEqual({ kind: 'speak', text: TEXT })
  })

  it('받아 둔 음성 재생이 실패한 뒤 브라우저 음성도 거절되면 숨기지 않고 다음 탭에서 다시 읽는다', async () => {
    counted(() => mp3Response())
    const { result } = renderVoice()
    await settled(result)
    act(() => result.current.press())
    act(() => fake.fail())

    act(() => fake.fail())

    expect(result.current.state).toBe('listen')
    act(() => result.current.press())
    expect(playbacks().at(-1)).toEqual({ kind: 'speak', text: TEXT })
    expect(result.current.state).toBe('playing')
  })

  it('받아 둔 음성 재생이 실패했고 브라우저 음성이 없으면 숨긴다', async () => {
    setup({ speechSupported: false })
    counted(() => mp3Response())
    const { result } = renderVoice()
    await settled(result)
    act(() => result.current.press())

    act(() => fake.fail())

    expect(result.current.state).toBe('hidden')
  })

  it('브라우저 음성이 실패하면 숨긴다', async () => {
    counted(() => problem(503, 'VOICE_UNAVAILABLE', '음성을 만들 수 없어요.'))
    const { result } = renderVoice()
    await settled(result)
    act(() => result.current.press())

    act(() => fake.fail())

    expect(result.current.state).toBe('hidden')
  })
})
