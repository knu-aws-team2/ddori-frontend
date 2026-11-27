import { describe, expect, it, vi } from 'vitest'
import {
  FALLBACK_NOTIFICATION,
  handleNotificationClick,
  handlePush,
  readPushJson,
  type SwClient,
  type SwMessage,
} from './handlers'

const payload = {
  type: 'alert-received',
  alertId: 12,
  title: '재난 알림이 왔어요',
  body: '눌러서 할 일을 확인해요.',
  url: '/child',
}

function fakeClient(url: string) {
  return {
    url,
    focus: vi.fn<() => Promise<unknown>>().mockResolvedValue(undefined),
    postMessage: vi.fn<(message: SwMessage) => void>(),
  } satisfies SwClient
}

describe('handlePush', () => {
  it('본문의 title, body 로 알림을 띄우고 열린 창마다 ddori:push 를 보낸다', async () => {
    const a = fakeClient('https://app.test/child')
    const b = fakeClient('https://app.test/guardian')
    const showNotification = vi.fn().mockResolvedValue(undefined)

    await handlePush(payload, {
      showNotification,
      matchAll: async () => [a, b],
    })

    expect(showNotification).toHaveBeenCalledWith(
      '재난 알림이 왔어요',
      expect.objectContaining({
        body: '눌러서 할 일을 확인해요.',
        icon: '/icons/icon-192.png',
        badge: '/icons/badge-96.png',
        tag: 'alert-received-12',
        lang: 'ko',
        data: { url: '/child' },
        renotify: true,
      }),
    )
    for (const c of [a, b]) {
      expect(c.postMessage).toHaveBeenCalledWith({
        kind: 'ddori:push',
        type: 'alert-received',
        alertId: 12,
      })
    }
  })

  async function tagFor(raw: unknown) {
    const showNotification = vi.fn().mockResolvedValue(undefined)
    await handlePush(raw, { showNotification, matchAll: async () => [] })
    return showNotification.mock.calls[0][1].tag
  }

  it('childId 가 있으면 tag 에 아이 id 를 넣는다', async () => {
    expect(
      await tagFor({ ...payload, type: 'reply-changed', childId: 7 }),
    ).toBe('reply-changed-12-7')
  })

  it('childId 가 없으면 tag 는 그대로다', async () => {
    expect(await tagFor(payload)).toBe('alert-received-12')
  })

  it('같은 아이는 같은 tag, 다른 아이는 다른 tag 다', async () => {
    const a = await tagFor({ ...payload, childId: 7 })
    const again = await tagFor({ ...payload, childId: 7 })
    const b = await tagFor({ ...payload, childId: 8 })
    expect(again).toBe(a)
    expect(b).not.toBe(a)
  })

  it('본문이 틀리면 대신하는 알림을 띄우고 창에는 보내지 않는다', async () => {
    const a = fakeClient('https://app.test/child')
    const showNotification = vi.fn().mockResolvedValue(undefined)

    await handlePush(null, { showNotification, matchAll: async () => [a] })

    expect(showNotification).toHaveBeenCalledWith(
      FALLBACK_NOTIFICATION.title,
      expect.objectContaining({
        body: FALLBACK_NOTIFICATION.body,
        icon: '/icons/icon-192.png',
        badge: '/icons/badge-96.png',
        data: { url: '/' },
      }),
    )
    expect(showNotification.mock.calls[0][1]).not.toHaveProperty('renotify')
    expect(a.postMessage).not.toHaveBeenCalled()
  })

  it('대신하는 알림 문구에 중간점과 em-dash 가 없다', () => {
    expect(
      `${FALLBACK_NOTIFICATION.title}${FALLBACK_NOTIFICATION.body}`,
    ).not.toMatch(/[·—]/)
  })
})

describe('handleNotificationClick', () => {
  const origin = 'https://app.test'

  it('같은 출처의 열린 창에 focus 하고 ddori:navigate 를 보낸다', async () => {
    const other = fakeClient('https://other.test/child')
    const mine = fakeClient('https://app.test/guardian')
    const openWindow = vi.fn()

    await handleNotificationClick(
      { url: '/child' },
      { origin, matchAll: async () => [other, mine], openWindow },
    )

    expect(mine.focus).toHaveBeenCalled()
    expect(mine.postMessage).toHaveBeenCalledWith({
      kind: 'ddori:navigate',
      url: '/child',
    })
    expect(other.focus).not.toHaveBeenCalled()
    expect(openWindow).not.toHaveBeenCalled()
  })

  it('focus 가 거절되면 새 창으로 연다', async () => {
    const mine = fakeClient('https://app.test/guardian')
    mine.focus.mockRejectedValue(new Error('focus 불가'))
    const openWindow = vi.fn().mockResolvedValue(undefined)

    await handleNotificationClick(
      { url: '/child' },
      { origin, matchAll: async () => [mine], openWindow },
    )

    expect(mine.postMessage).toHaveBeenCalledWith({
      kind: 'ddori:navigate',
      url: '/child',
    })
    expect(openWindow).toHaveBeenCalledWith('/child')
  })

  it('열린 창이 없으면 url 로 새 창을 연다', async () => {
    const openWindow = vi.fn().mockResolvedValue(undefined)
    await handleNotificationClick(
      { url: '/child' },
      { origin, matchAll: async () => [], openWindow },
    )
    expect(openWindow).toHaveBeenCalledWith('/child')
  })

  it('data.url 이 허용 밖이면 / 로 연다', async () => {
    const openWindow = vi.fn().mockResolvedValue(undefined)
    await handleNotificationClick(
      { url: 'https://evil' },
      { origin, matchAll: async () => [], openWindow },
    )
    expect(openWindow).toHaveBeenCalledWith('/')
  })
})

describe('readPushJson', () => {
  it('data 가 없으면 null 을 돌려준다', () => {
    expect(readPushJson(null)).toBeNull()
    expect(readPushJson(undefined)).toBeNull()
  })

  it('json() 이 던지면 null 을 돌려준다', () => {
    const data = {
      json: () => {
        throw new SyntaxError('잘못된 JSON')
      },
    }
    expect(readPushJson(data)).toBeNull()
  })

  it('올바른 JSON 은 그대로 돌려준다', () => {
    expect(readPushJson({ json: () => ({ a: 1 }) })).toEqual({ a: 1 })
  })
})
