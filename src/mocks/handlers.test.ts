import { describe, expect, it, vi } from 'vitest'
import { mockGuardian, mockSeedLinkCode, resetMockDb } from '@/mocks/db'
import {
  listGuardianAlertsFor,
  prepareLiveScenario,
  runLiveTimeline,
} from '@/mocks/guardian-alerts'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { childToken, createMockToken, guardianToken } from '@/mocks/token'

// MSW 핸들러가 backend 인증 규칙(README "인증" 절)을 흉내 내는지 본다.
function call(
  method: string,
  path: string,
  { token, body }: { token?: string; body?: unknown } = {},
) {
  const headers = new Headers({ 'Content-Type': 'application/json' })
  if (token) headers.set('Authorization', `Bearer ${token}`)
  return fetch(new URL(path, window.location.origin), {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

async function codeOf(response: Response): Promise<string> {
  const body = (await response.json()) as { code: string }
  return body.code
}

describe('MSW 인증 핸들러', () => {
  it('/api/auth/** 에 토큰이 붙어 오면 401 UNAUTHORIZED 다', async () => {
    const response = await call('POST', '/api/auth/guardian/login', {
      token: guardianToken(),
      body: { loginId: mockGuardian.loginId, password: mockGuardian.password },
    })
    expect(response.status).toBe(401)
    expect(await codeOf(response)).toBe('UNAUTHORIZED')
  })

  it.each([
    ['/api/guardians/me', childToken, 'FORBIDDEN', 403],
    ['/api/children/me', guardianToken, 'FORBIDDEN', 403],
    ['/api/children/me/training/sections', guardianToken, 'FORBIDDEN', 403],
    ['/api/children/me/badges', guardianToken, 'FORBIDDEN', 403],
    ['/api/children/me/shelters', guardianToken, 'FORBIDDEN', 403],
    ['/api/guardians/me', () => undefined, 'UNAUTHORIZED', 401],
    [
      '/api/children/me/training/sections',
      () => undefined,
      'UNAUTHORIZED',
      401,
    ],
    ['/api/children/me/badges', () => undefined, 'UNAUTHORIZED', 401],
    ['/api/children/me/shelters', () => undefined, 'UNAUTHORIZED', 401],
    ['/api/guardians/me/children/10/badges', childToken, 'FORBIDDEN', 403],
    ['/api/guardians/me/children/10/shelters', childToken, 'FORBIDDEN', 403],
    [
      '/api/guardians/me/children/10/shelters',
      () => undefined,
      'UNAUTHORIZED',
      401,
    ],
    [
      '/api/guardians/me/children/10/badges',
      () => undefined,
      'UNAUTHORIZED',
      401,
    ],
    ['/api/regions', () => undefined, 'UNAUTHORIZED', 401],
    ['/api/guardians/me/alerts', childToken, 'FORBIDDEN', 403],
    ['/api/guardians/me/events', childToken, 'FORBIDDEN', 403],
    ['/api/guardians/me/events', () => undefined, 'UNAUTHORIZED', 401],
    [
      '/api/children/me',
      () =>
        createMockToken({ sub: '10', role: 'CHILD' }, { expiresInSeconds: -1 }),
      'UNAUTHORIZED',
      401,
    ],
  ])('%s 는 맞지 않는 토큰에 %s 를 준다', async (path, token, code, status) => {
    const response = await call('GET', path, { token: token() })
    expect(response.status).toBe(status)
    expect(await codeOf(response)).toBe(code)
  })

  it('아이 토큰으로 내 정보를 본다', async () => {
    const response = await call('GET', '/api/children/me', {
      token: childToken(10),
    })
    await expect(response.json()).resolves.toEqual({
      id: 10,
      name: '김아이',
      regionName: '대구광역시 북구',
      totalPoints: 0,
      level: 1,
      levelTitle: '새싹 대원',
    })
  })

  it('지역이 없는 아이의 내 정보는 regionName 키를 null 로 보낸다', async () => {
    const response = await call('GET', '/api/children/me', {
      token: childToken(11),
    })
    const body = (await response.json()) as Record<string, unknown>
    expect(body).toHaveProperty('regionName', null)
  })

  it('보호자 토큰으로 내 정보를 본다', async () => {
    const response = await call('GET', '/api/guardians/me', {
      token: guardianToken(1),
    })
    await expect(response.json()).resolves.toEqual({
      id: 1,
      loginId: mockGuardian.loginId,
      name: mockGuardian.name,
    })
  })

  it('연결 코드는 한 번만 쓸 수 있다', async () => {
    const login = () =>
      call('POST', '/api/auth/child/login', {
        body: { linkCode: mockSeedLinkCode },
      })
    expect((await login()).status).toBe(200)
    const again = await login()
    expect(again.status).toBe(401)
    expect(await codeOf(again)).toBe('INVALID_LINK_CODE')
  })

  it('재발급하면 이전 코드는 바로 못 쓴다', async () => {
    const reissued = await call(
      'POST',
      '/api/guardians/me/children/10/link-code',
      { token: guardianToken(1) },
    )
    expect(reissued.status).toBe(200)
    const old = await call('POST', '/api/auth/child/login', {
      body: { linkCode: mockSeedLinkCode },
    })
    expect(await codeOf(old)).toBe('INVALID_LINK_CODE')
  })

  it('다른 보호자의 아이 코드는 받을 수 없다(CHILD_NOT_FOUND)', async () => {
    // 새로 가입한 보호자는 id 2 를 받는다.
    await call('POST', '/api/auth/guardian/signup', {
      body: { loginId: 'other1', password: 'x'.repeat(8), name: '다른보호' },
    })
    const other = await call(
      'POST',
      '/api/guardians/me/children/10/link-code',
      { token: guardianToken(2) },
    )
    expect(other.status).toBe(404)
    expect(await codeOf(other)).toBe('CHILD_NOT_FOUND')
  })

  it('지역 목록 밖의 지역으로 아이를 등록하면 INVALID_INPUT 이다', async () => {
    const response = await call('POST', '/api/guardians/me/children', {
      token: guardianToken(1),
      body: { name: '새아이', regionName: '없는시 없는구' },
    })
    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({
      code: 'INVALID_INPUT',
      errors: [{ field: 'regionName' }],
    })
  })

  it('empty 시나리오는 지역과 학습 섹션 목록이 비어 있고 인증 규칙은 그대로다', async () => {
    server.use(...scenarios.empty)
    const listed = await call('GET', '/api/regions', {
      token: guardianToken(1),
    })
    await expect(listed.json()).resolves.toEqual([])
    expect((await call('GET', '/api/regions')).status).toBe(401)

    const sections = await call('GET', '/api/children/me/training/sections', {
      token: childToken(10),
    })
    await expect(sections.json()).resolves.toEqual([])
    expect(
      (await call('GET', '/api/children/me/training/sections')).status,
    ).toBe(401)

    const shelters = await call('GET', '/api/children/me/shelters', {
      token: childToken(10),
    })
    await expect(shelters.json()).resolves.toEqual([])
    expect((await call('GET', '/api/children/me/shelters')).status).toBe(401)
  })

  it('내 아이 목록은 등록한 순서이고 연결 코드를 담지 않는다', async () => {
    const response = await call('GET', '/api/guardians/me/children', {
      token: guardianToken(1),
    })
    await expect(response.json()).resolves.toEqual([
      { id: 10, name: '김아이', regionName: '대구광역시 북구' },
      { id: 11, name: '김둘째', regionName: null },
    ])
    const forbidden = await call('GET', '/api/guardians/me/children', {
      token: childToken(10),
    })
    expect(forbidden.status).toBe(403)
    expect((await call('GET', '/api/guardians/me/children')).status).toBe(401)
    server.use(...scenarios.empty)
    const empty = await call('GET', '/api/guardians/me/children', {
      token: guardianToken(1),
    })
    await expect(empty.json()).resolves.toEqual([])
  })

  it('보호자는 내 아이 배지를 아이 화면과 같은 값으로 보고, 남의 아이와 없는 아이는 CHILD_NOT_FOUND 다', async () => {
    const mine = await call('GET', '/api/guardians/me/children/10/badges', {
      token: guardianToken(1),
    })
    expect(mine.status).toBe(200)
    const fromChild = await call('GET', '/api/children/me/badges', {
      token: childToken(10),
    })
    await expect(mine.json()).resolves.toEqual(await fromChild.json())

    // 학습 목데이터가 없는 둘째는 아직 훈련 전이다.
    const second = await call('GET', '/api/guardians/me/children/11/badges', {
      token: guardianToken(1),
    })
    const secondBadges = (await second.json()) as Array<{
      earned: boolean
      currentLessonCount: number
    }>
    expect(secondBadges).toHaveLength(5)
    expect(secondBadges.every((badge) => !badge.earned)).toBe(true)
    expect(secondBadges.every((badge) => badge.currentLessonCount === 0)).toBe(
      true,
    )

    await call('POST', '/api/auth/guardian/signup', {
      body: { loginId: 'other1', password: 'x'.repeat(8), name: '다른보호' },
    })
    const others = await call('GET', '/api/guardians/me/children/10/badges', {
      token: guardianToken(2),
    })
    expect(others.status).toBe(404)
    expect(await codeOf(others)).toBe('CHILD_NOT_FOUND')
    const missing = await call('GET', '/api/guardians/me/children/999/badges', {
      token: guardianToken(1),
    })
    expect(missing.status).toBe(404)
    expect(await codeOf(missing)).toBe('CHILD_NOT_FOUND')
  })

  it('또또 Q&A 는 아이 토큰과 1~200자 질문을 검사한다', async () => {
    const noToken = await call('POST', '/api/children/me/qa', {
      body: { question: '지진 나면 어떻게 해요?' },
    })
    expect(noToken.status).toBe(401)
    expect(await codeOf(noToken)).toBe('UNAUTHORIZED')

    const guardian = await call('POST', '/api/children/me/qa', {
      token: guardianToken(1),
      body: { question: '지진 나면 어떻게 해요?' },
    })
    expect(guardian.status).toBe(403)
    expect(await codeOf(guardian)).toBe('FORBIDDEN')

    const blank = await call('POST', '/api/children/me/qa', {
      token: childToken(10),
      body: { question: '   ' },
    })
    expect(blank.status).toBe(400)
    expect(await codeOf(blank)).toBe('INVALID_INPUT')

    const tooLong = await call('POST', '/api/children/me/qa', {
      token: childToken(10),
      body: { question: '가'.repeat(201) },
    })
    expect(tooLong.status).toBe(400)
    expect(await codeOf(tooLong)).toBe('INVALID_INPUT')
  })
})

describe('MSW 보호자 아이 상태', () => {
  it('보호자 토큰으로 최신순 알림과 아이 응답을 본다', async () => {
    const response = await call('GET', '/api/guardians/me/alerts', {
      token: guardianToken(1),
    })
    const alerts = (await response.json()) as Array<{ id: number }>
    expect(alerts.map((alert) => alert.id)).toEqual([5, 3, 8, 2, 7])
  })

  it('empty 시나리오는 보호자 아이 상태도 비어 있다', async () => {
    server.use(...scenarios.empty)
    const response = await call('GET', '/api/guardians/me/alerts', {
      token: guardianToken(1),
    })
    await expect(response.json()).resolves.toEqual([])
  })

  it('스트림은 text/event-stream 으로 connected 를 먼저 보낸다', async () => {
    const controller = new AbortController()
    const response = await fetch(
      new URL('/api/guardians/me/events', window.location.origin),
      {
        headers: { Authorization: `Bearer ${guardianToken(1)}` },
        signal: controller.signal,
      },
    )
    expect(response.headers.get('Content-Type')).toBe('text/event-stream')
    const reader = response.body!.getReader()
    const { value } = await reader.read()
    expect(new TextDecoder().decode(value)).toBe('event:connected\ndata:{}\n\n')
    controller.abort()
  })

  it('guardian-live 는 받은 알림 없이 시작하고, 3초마다 새 알림, 응답 없음, 괜찮아요, 도와줘요, 위치만 바뀜을 보내고 조회 값도 바꾼다', () => {
    vi.useFakeTimers()
    prepareLiveScenario()
    expect(listGuardianAlertsFor(1)).toEqual([])
    const sent: Array<{ event: string; data: Record<string, unknown> }> = []
    const stop = runLiveTimeline({
      send: (event, data) =>
        sent.push({ event, data: data as Record<string, unknown> }),
      write: () => {},
      close: () => {},
    })
    vi.advanceTimersByTime(3_000)
    // 새 알림을 보낼 때 조회에도 응답 전인 새 알림이 있다(다시 불러오면 응답대기 P-02).
    expect(sent.map(({ event }) => event)).toEqual(['alert-received'])
    expect(sent[0]?.data).toMatchObject({ alertId: 9, childIds: [10] })
    expect(listGuardianAlertsFor(1)).toMatchObject([
      { id: 9, children: [{ childId: 10, reply: null, remindCount: 0 }] },
    ])
    vi.advanceTimersByTime(12_000)
    stop()
    expect(sent.map(({ event }) => event)).toEqual([
      'alert-received',
      'no-response',
      'reply-changed',
      'reply-changed',
      'reply-changed',
    ])
    expect(sent.slice(2).map(({ data }) => data.statusChanged)).toEqual([
      true,
      true,
      false,
    ])
    const [live] = listGuardianAlertsFor(1)
    expect(live?.id).toBe(9)
    expect(live?.children?.[0]).toMatchObject({
      remindCount: 1,
      reply: { status: 'HELP' },
    })
  })
})

describe('MSW 알림 음성', () => {
  const VOICE = '/api/children/me/alerts/3/voice'

  it('기본은 503 VOICE_UNAVAILABLE 이다', async () => {
    const response = await call('GET', VOICE, { token: childToken(10) })
    expect(response.status).toBe(503)
    expect(await codeOf(response)).toBe('VOICE_UNAVAILABLE')
  })

  it('받지 않은 알림이면 404 ALERT_NOT_FOUND 다', async () => {
    const response = await call('GET', '/api/children/me/alerts/1/voice', {
      token: childToken(10),
    })
    expect(response.status).toBe(404)
    expect(await codeOf(response)).toBe('ALERT_NOT_FOUND')
  })

  it('보호자 토큰이면 403 FORBIDDEN 이다', async () => {
    const response = await call('GET', VOICE, { token: guardianToken() })
    expect(response.status).toBe(403)
    expect(await codeOf(response)).toBe('FORBIDDEN')
  })

  it('변환 중(PENDING) 알림의 음성을 불러도 상세의 변환 진행이 줄지 않는다', async () => {
    const detail = () =>
      call('GET', '/api/children/me/alerts/5', { token: childToken(10) })
    const statusAfter = async (voiceCalls: number) => {
      resetMockDb()
      for (let i = 0; i < voiceCalls; i += 1) {
        await call('GET', '/api/children/me/alerts/5/voice', {
          token: childToken(10),
        })
      }
      const body = (await (await detail()).json()) as {
        conversionStatus: string
      }
      const second = (await (await detail()).json()) as {
        conversionStatus: string
      }
      return [body.conversionStatus, second.conversionStatus]
    }

    expect(await statusAfter(3)).toEqual(await statusAfter(0))
    expect(await statusAfter(0)).toEqual(['PENDING', 'PENDING'])
  })
})
