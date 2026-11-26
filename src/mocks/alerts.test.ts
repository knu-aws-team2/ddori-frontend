import { describe, expect, it } from 'vitest'
import { mockReplyOf } from '@/mocks/alerts'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { childToken, guardianToken } from '@/mocks/token'

// MSW 알림 핸들러가 backend README 의 "아이 지역과 재난 알림 조회", "아이 응답" 규칙을 흉내 내는지 본다.
function call(
  method: string,
  path: string,
  { token = childToken(10), body }: { token?: string; body?: unknown } = {},
) {
  return fetch(new URL(path, window.location.origin), {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

async function json<T>(response: Response): Promise<T> {
  return (await response.json()) as T
}

type Detail = {
  id: number
  conversionStatus: string
  easyMessage: string
  terms: unknown[]
  myReply: unknown
  actionCards: unknown[]
}

describe('MSW 아이 알림 핸들러', () => {
  it('내 지역의 최근 7일 알림을 최신순으로 주고, 목록에는 myReply, actionCards 가 없다', async () => {
    const list = await json<Record<string, unknown>[]>(
      await call('GET', '/api/children/me/alerts'),
    )
    // 다른 지역(1)과 7일이 지난 알림(6)은 없다.
    expect(list.map((alert) => alert.id)).toEqual([5, 3, 2, 7])
    expect(list[0]).not.toHaveProperty('myReply')
    expect(list[0]).not.toHaveProperty('actionCards')
    expect(list[0]).toMatchObject({ remindCount: 0, lastRemindedAt: null })
  })

  it('지역이 없는 아이는 빈 목록이다', async () => {
    const response = await call('GET', '/api/children/me/alerts', {
      token: childToken(11),
    })
    await expect(response.json()).resolves.toEqual([])
  })

  it('PENDING 은 기본 문장과 빈 단어 풀이를 주다가, 상세를 두 번 읽은 뒤 DONE 이 된다', async () => {
    const first = await json<Detail>(
      await call('GET', '/api/children/me/alerts/5'),
    )
    expect(first).toMatchObject({ conversionStatus: 'PENDING', terms: [] })
    expect(first.myReply).toBeNull()
    expect(first.actionCards).toHaveLength(6)
    await call('GET', '/api/children/me/alerts/5')
    const done = await json<Detail>(
      await call('GET', '/api/children/me/alerts/5'),
    )
    expect(done.conversionStatus).toBe('DONE')
    expect(done.terms).toHaveLength(2)
  })

  it('FAILED 는 기본 문장만 주고, 단어 풀이가 없는 DONE 알림도 있다', async () => {
    const failed = await json<Detail>(
      await call('GET', '/api/children/me/alerts/2'),
    )
    expect(failed).toMatchObject({ conversionStatus: 'FAILED', terms: [] })
    expect(failed.easyMessage).not.toBe('')
    const noTerms = await json<Detail>(
      await call('GET', '/api/children/me/alerts/7'),
    )
    expect(noTerms).toMatchObject({ conversionStatus: 'DONE', terms: [] })
    expect(noTerms.actionCards).toEqual([])
  })

  it.each([
    ['다른 지역', 1],
    ['7일이 지난', 6],
    ['없는', 999],
  ])('%s 알림은 ALERT_NOT_FOUND 다', async (_, id) => {
    const response = await call('GET', `/api/children/me/alerts/${id}`)
    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toMatchObject({
      code: 'ALERT_NOT_FOUND',
    })
  })

  it('보호자 토큰은 403 이다', async () => {
    const response = await call('GET', '/api/children/me/alerts', {
      token: guardianToken(1),
    })
    expect(response.status).toBe(403)
  })

  it('응답을 저장하고, 위치 없는 HELP 는 이전 위치를 남기고, SAFE 는 위치를 지운다', async () => {
    const path = '/api/children/me/alerts/3/reply'
    const location = { latitude: 35.8858, longitude: 128.5828 }
    const help = await call('PUT', path, { body: { status: 'HELP', location } })
    await expect(help.json()).resolves.toMatchObject({
      alertId: 3,
      status: 'HELP',
      location,
    })
    await call('PUT', path, { body: { status: 'HELP' } })
    expect(mockReplyOf(10, 3)?.location).toEqual(location)

    const safe = await json<{ location: unknown }>(
      await call('PUT', path, { body: { status: 'SAFE' } }),
    )
    expect(safe.location).toBeNull()
    const detail = await json<Detail>(
      await call('GET', '/api/children/me/alerts/3'),
    )
    expect(detail.myReply).toMatchObject({ status: 'SAFE', location: null })
  })

  it('같은 값을 다시 보내면 respondedAt 이 바뀌지 않는다', async () => {
    const path = '/api/children/me/alerts/3/reply'
    const first = await json<{ respondedAt: string }>(
      await call('PUT', path, { body: { status: 'SAFE' } }),
    )
    const again = await json<{ respondedAt: string }>(
      await call('PUT', path, { body: { status: 'SAFE' } }),
    )
    expect(again.respondedAt).toBe(first.respondedAt)
  })

  it.each([
    [
      'SAFE 에 위치',
      { status: 'SAFE', location: { latitude: 35, longitude: 128 } },
      'LOCATION_NOT_ALLOWED',
    ],
    [
      '범위 밖 위도',
      { status: 'HELP', location: { latitude: 91, longitude: 128 } },
      'INVALID_INPUT',
    ],
    ['status 없음', {}, 'INVALID_INPUT'],
  ])('%s 은 400 %s 다', async (_, body, code) => {
    const response = await call('PUT', '/api/children/me/alerts/3/reply', {
      body,
    })
    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({ code })
    expect(mockReplyOf(10, 3)).toBeUndefined()
  })

  it('받지 않은 알림에는 응답을 저장하지 않는다(ALERT_NOT_FOUND)', async () => {
    const response = await call('PUT', '/api/children/me/alerts/1/reply', {
      body: { status: 'SAFE' },
    })
    expect(response.status).toBe(404)
    expect(mockReplyOf(10, 1)).toBeUndefined()
  })

  it('empty 시나리오는 아이 알림 목록이 비어 있다', async () => {
    server.use(...scenarios.empty)
    const response = await call('GET', '/api/children/me/alerts')
    await expect(response.json()).resolves.toEqual([])
  })

  it('alert-failed 시나리오는 가장 최근 알림이 FAILED 다', async () => {
    server.use(...scenarios['alert-failed'])
    const list = await json<{ id: number; conversionStatus: string }[]>(
      await call('GET', '/api/children/me/alerts'),
    )
    expect(list[0]).toMatchObject({ id: 8, conversionStatus: 'FAILED' })
    // 여러 번 불러도 한 번만 더한다.
    const again = await json<unknown[]>(
      await call('GET', '/api/children/me/alerts'),
    )
    expect(again).toHaveLength(list.length)
  })

  it('reply-not-found 시나리오는 응답이 ALERT_NOT_FOUND 다', async () => {
    server.use(...scenarios['reply-not-found'])
    const response = await call('PUT', '/api/children/me/alerts/3/reply', {
      body: { status: 'SAFE' },
    })
    expect(response.status).toBe(404)
    expect(mockReplyOf(10, 3)).toBeUndefined()
  })
})
