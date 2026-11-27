import { describe, expect, it } from 'vitest'
import { mockReplyOf, putMockAlert, type MockAlert } from '@/mocks/alerts'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { adminToken, childToken, guardianToken } from '@/mocks/token'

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
    expect(first.actionCards).toHaveLength(4)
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

// 재난 종류에서 행동 카드 묶음을 고르는 규칙과 문장은 backend 의 R__seed_action_cards.sql 을 따른다.
describe('MSW 행동 카드 묶음', () => {
  function alertOf(id: number, disasterType: string): MockAlert {
    return {
      id,
      regionName: '대구광역시 북구',
      disasterType,
      emergencyStep: '긴급재난',
      issuedAt: Date.now(),
      originalMessage: `[테스트] ${disasterType}`,
      conversionStatus: 'DONE',
      converted: { easyMessage: '쉬운 말', terms: [] },
      pendingReadsLeft: null,
    }
  }

  async function cardsOf(
    id: number,
    disasterType: string,
  ): Promise<{ step: number; text: string }[]> {
    putMockAlert(alertOf(id, disasterType))
    const detail = await json<{
      actionCards: { step: number; text: string }[]
    }>(await call('GET', `/api/children/me/alerts/${id}`))
    return detail.actionCards
  }

  it.each([
    ['지진', 4, '책상 밑으로 들어가 다리를 잡아요'],
    ['호우', 4, '밖으로 나가지 말고 안에 있어요'],
    ['홍수', 4, '밖으로 나가지 말고 안에 있어요'],
    ['태풍', 4, '밖으로 나가지 말고 안에 있어요'],
    ['산사태', 4, '밖으로 나가지 말고 안에 있어요'],
    ['화재', 4, '불이 나면 "불이야!" 외쳐요'],
    ['폭염', 4, '되도록 밖에서 놀지 않아요'],
  ])(
    '%s 는 카드 %i장이고 첫 문장이 backend 와 같다',
    async (type, count, first) => {
      const cards = await cardsOf(40, type)
      expect(cards).toHaveLength(count)
      expect(cards.map((card) => card.step)).toEqual(
        Array.from({ length: count }, (_, index) => index + 1),
      )
      expect(cards[0]?.text).toBe(first)
    },
  )

  // 원문(backend data/action-guides/earthquake.md) 순서: 흔들릴 때, 건물 밖으로 나갈 때, 건물 밖으로 나왔을 때, 대피 장소를 찾을 때(#156)
  it('지진 카드 4장은 국민행동요령 순서이고, 머리를 감싸는 카드는 밖에 나온 뒤의 일이다', async () => {
    const cards = await cardsOf(42, '지진')
    expect(cards).toEqual([
      { step: 1, text: '책상 밑으로 들어가 다리를 잡아요' },
      { step: 2, text: '흔들림이 멈추면 계단으로 나가요' },
      { step: 3, text: '밖에 나오면 가방으로 머리를 감싸요' },
      { step: 4, text: '운동장처럼 넓은 곳으로 가요' },
    ])
  })

  it('변환 전 지진 알림은 backend 기본 문장(FallbackSentences)과 같은 문장을 준다', async () => {
    putMockAlert({
      ...alertOf(43, '지진'),
      conversionStatus: 'PENDING',
      converted: { easyMessage: '', terms: [] },
      pendingReadsLeft: 5,
    })
    const detail = await json<Detail>(
      await call('GET', '/api/children/me/alerts/43'),
    )
    expect(detail.easyMessage).toBe(
      '땅이 흔들리는 지진 알림이 왔어요. 가까운 어른과 함께 안내를 확인해요.',
    )
  })

  it('묶음이 없는 재난 종류(미세먼지)는 카드가 없다', async () => {
    await expect(cardsOf(41, '미세먼지')).resolves.toEqual([])
  })

  it('변환에 실패한(FAILED) 호우 알림 상세에도 카드 4장이 있다', async () => {
    server.use(...scenarios['alert-failed'])
    const list = await json<{ id: number }[]>(
      await call('GET', '/api/children/me/alerts'),
    )
    const latest = list[0]
    const detail = await json<Detail>(
      await call('GET', `/api/children/me/alerts/${latest?.id}`),
    )
    expect(detail.conversionStatus).toBe('FAILED')
    expect(detail.actionCards).toHaveLength(4)
  })
})

it('관리자가 지정한 일련번호와 자동 발급 번호가 겹쳐도 새 알림을 만든다', async () => {
  const token = adminToken()
  const path = '/api/mock/disaster-messages'
  const body = {
    regionName: '대구광역시 북구',
    disasterType: '지진',
    emergencyStep: '긴급재난',
    message: '테스트 알림',
  }
  const manual = await call('POST', path, {
    token,
    body: { ...body, serialNumber: 'MOCK-auto-1' },
  })
  expect(manual.status).toBe(201)
  const auto = await call('POST', path, { token, body })
  expect(auto.status).toBe(201)
  expect((await auto.json()).serialNumber).not.toBe('MOCK-auto-1')
})
