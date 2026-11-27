import { describe, expect, it, vi } from 'vitest'
import { resetMockDb } from '@/mocks/db'
import { server } from '@/mocks/node'
import { childToken, guardianToken } from '@/mocks/token'
import { isScenarioName, resetAlertArrives, scenarios } from '@/mocks/scenarios'
import { voiceEnvironmentFor } from '@/mocks/voice-environment'

// 실제 API 핸들러가 아직 없어, 테스트 전용 경로로 시나리오가 응답을 바꾸는지만 확인한다.
const url = () => new URL('/api/example', window.location.origin)

// onUnhandledFrame: 'error' 가 막은 요청은 fetch 가 이 원인으로 실패한다.
const unhandled = {
  cause: expect.objectContaining({
    message: expect.stringContaining('onUnhandledFrame'),
  }),
}

describe('MSW 시나리오', () => {
  it('loading 은 /api 요청을 끝내지 않는다', async () => {
    server.use(...scenarios.loading)
    const controller = new AbortController()
    const request = fetch(url(), { signal: controller.signal })
    const result = await Promise.race([
      request.then(() => 'done'),
      new Promise((resolve) => setTimeout(() => resolve('pending'), 50)),
    ])
    expect(result).toBe('pending')
    controller.abort()
    await expect(request).rejects.toThrow()
  })

  it('error 는 /api 요청에 500 INTERNAL_ERROR 를 돌려준다', async () => {
    server.use(...scenarios.error)
    const response = await fetch(url())
    expect(response.status).toBe(500)
    expect(response.headers.get('Content-Type')).toBe(
      'application/problem+json',
    )
    await expect(response.json()).resolves.toMatchObject({
      status: 500,
      code: 'INTERNAL_ERROR',
    })
  })

  it('offline 은 /api 요청을 네트워크 오류로 끝낸다', async () => {
    server.use(...scenarios.offline)
    await expect(fetch(url())).rejects.toThrow(TypeError)
  })

  it('처리하지 않은 요청은 실제 네트워크로 보내지 않고 오류로 끝낸다', async () => {
    server.use(...scenarios.default)
    await expect(fetch(url())).rejects.toMatchObject(unhandled)
  })

  it('resetHandlers 뒤에는 고른 시나리오가 풀린다', async () => {
    server.use(...scenarios.error)
    server.resetHandlers()
    // error 의 500 응답 대신, 처리하지 않은 요청 오류가 난다.
    await expect(fetch(url())).rejects.toMatchObject(unhandled)
  })

  it.each([
    'default',
    'loading',
    'empty',
    'alert-failed',
    'alert-water',
    'alert-fire',
    'alert-heat',
    'alert-no-cards',
    'alert-arrives',
    'reply-not-found',
    'voice-polly',
    'voice-failed',
    'voice-slow',
    'voice-unsupported',
    'hero-image-slow',
    'guardian-live',
    'guardian-unauthorized',
    'error',
    'offline',
  ])('%s 는 시나리오 이름이다', (name) => {
    expect(isScenarioName(name)).toBe(true)
  })

  it('voice-polly 의 지진 알림 문장은 원문에 있는 행동만 쓴다(#156)', async () => {
    server.use(...scenarios['voice-polly'])
    const detail = (await (
      await fetch(
        new URL('/api/children/me/alerts/31', window.location.origin),
        {
          headers: { Authorization: `Bearer ${childToken(10)}` },
        },
      )
    ).json()) as { originalMessage: string; easyMessage: string }
    expect(detail.originalMessage).toContain('낙하물에 유의하고 넓은 곳으로')
    expect(detail.easyMessage).toBe(
      '땅이 흔들려요. 떨어지는 물건을 조심하고 넓은 곳으로 가요.',
    )
  })

  it.each([
    ['alert-water', 20, '호우', 4],
    ['alert-fire', 21, '화재', 4],
    ['alert-heat', 22, '폭염', 4],
    ['alert-no-cards', 23, '미세먼지', 0],
  ] as const)(
    '%s 는 가장 최근 알림(%i번, %s)을 더하고 행동 카드가 %i장이다',
    async (name, id, disasterType, cards) => {
      server.use(...scenarios[name])
      const origin = window.location.origin
      const headers = { Authorization: `Bearer ${childToken(10)}` }
      const list = (await (
        await fetch(new URL('/api/children/me/alerts', origin), { headers })
      ).json()) as { id: number; disasterType: string }[]
      expect(list[0]).toMatchObject({ id, disasterType })
      const detail = (await (
        await fetch(new URL(`/api/children/me/alerts/${id}`, origin), {
          headers,
        })
      ).json()) as { actionCards: unknown[] }
      expect(detail.actionCards).toHaveLength(cards)
    },
  )

  it('alert-arrives 는 아이 알림 목록이 처음 12초 동안 비어 있다가 응답 전 새 알림이 생긴다', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    server.use(...scenarios['alert-arrives'])
    const origin = window.location.origin
    const headers = { Authorization: `Bearer ${childToken(10)}` }
    const list = async () =>
      (await (
        await fetch(new URL('/api/children/me/alerts', origin), { headers })
      ).json()) as { id: number }[]

    await expect(list()).resolves.toEqual([])
    vi.advanceTimersByTime(11_000)
    await expect(list()).resolves.toEqual([])
    vi.advanceTimersByTime(1_500)
    const arrived = await list()
    expect(arrived[0]).toBeDefined()
    const detail = (await (
      await fetch(
        new URL(`/api/children/me/alerts/${arrived[0]?.id}`, origin),
        {
          headers,
        },
      )
    ).json()) as { myReply: unknown }
    expect(detail.myReply).toBeNull()
  })

  it('resetAlertArrives 를 부르면 alert-arrives 의 12초를 처음부터 다시 센다', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    server.use(...scenarios['alert-arrives'])
    const headers = { Authorization: `Bearer ${childToken(10)}` }
    const list = async () =>
      (await (
        await fetch(
          new URL('/api/children/me/alerts', window.location.origin),
          {
            headers,
          },
        )
      ).json()) as unknown[]

    await list()
    vi.advanceTimersByTime(13_000)
    expect((await list()).length).toBeGreaterThan(0)

    resetAlertArrives()
    resetMockDb()
    await expect(list()).resolves.toEqual([])
    vi.advanceTimersByTime(13_000)
    expect((await list()).length).toBeGreaterThan(0)
  })

  it.each([
    'push-granted',
    'push-denied',
    'push-denied-app',
    'push-ios-browser',
    'push-unsupported',
    'push-samsung',
    'push-unavailable',
    'push-error',
  ] as const)(
    '%s 는 알림이 없어 두 홈이 평상시가 되고 연결된 아이는 그대로다',
    async (name) => {
      server.use(...scenarios[name])
      const origin = window.location.origin
      const get = (path: string, token: string) =>
        fetch(new URL(path, origin), {
          headers: { Authorization: `Bearer ${token}` },
        }).then((response) => response.json() as Promise<unknown[]>)
      await expect(
        get('/api/children/me/alerts', childToken(10)),
      ).resolves.toEqual([])
      await expect(
        get('/api/guardians/me/alerts', guardianToken(1)),
      ).resolves.toEqual([])
      expect(
        (await get('/api/guardians/me/children', guardianToken(1))).length,
      ).toBeGreaterThan(0)
    },
  )

  describe('음성 시나리오', () => {
    const voice = () =>
      fetch(
        new URL('/api/children/me/alerts/31/voice', window.location.origin),
        {
          headers: { Authorization: `Bearer ${childToken(10)}` },
        },
      )

    it('voice-polly 는 알림 31번 음성을 audio/mpeg 로 돌려준다', async () => {
      server.use(...scenarios['voice-polly'])
      const response = await voice()
      expect(response.status).toBe(200)
      expect(response.headers.get('Content-Type')).toBe('audio/mpeg')
    })

    it('voice-failed 는 502 VOICE_SYNTHESIS_FAILED 를 돌려준다', async () => {
      server.use(...scenarios['voice-failed'])
      const response = await voice()
      expect(response.status).toBe(502)
      await expect(response.json()).resolves.toMatchObject({
        code: 'VOICE_SYNTHESIS_FAILED',
      })
    })

    it('voice-unsupported 는 음성 API 가 503 이다', async () => {
      server.use(...scenarios['voice-unsupported'])
      const response = await voice()
      expect(response.status).toBe(503)
    })

    it('voice-slow 는 3초 뒤에 음성을 돌려준다', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
      try {
        server.use(...scenarios['voice-slow'])
        const request = voice()
        const early = await Promise.race([
          request.then(() => 'done'),
          new Promise((resolve) => setTimeout(() => resolve('pending'), 500)),
        ])
        expect(early).toBe('pending')
        await vi.advanceTimersByTimeAsync(3000)
        expect((await request).status).toBe(200)
      } finally {
        vi.useRealTimers()
      }
    })

    it('음성 시나리오는 알림 31번 지진 알림을 가장 최근으로 더한다', async () => {
      server.use(...scenarios['voice-polly'])
      const list = (await (
        await fetch(
          new URL('/api/children/me/alerts', window.location.origin),
          {
            headers: { Authorization: `Bearer ${childToken(10)}` },
          },
        )
      ).json()) as { id: number; disasterType: string }[]
      expect(list[0]).toMatchObject({ id: 31, disasterType: '지진' })
    })

    it('voiceEnvironmentFor 는 voice-unsupported 에서만 음성 미지원 환경을 돌려준다', () => {
      expect(voiceEnvironmentFor('voice-unsupported')?.speechSupported()).toBe(
        false,
      )
      expect(voiceEnvironmentFor('default')).toBeNull()
      expect(voiceEnvironmentFor('voice-polly')).toBeNull()
    })
  })

  it.each(['', 'unknown', 'toString'])(
    '%s 는 시나리오 이름이 아니다',
    (name) => {
      expect(isScenarioName(name)).toBe(false)
    },
  )
})
