import { describe, expect, it } from 'vitest'
import {
  MOCK_VAPID_PUBLIC_KEY,
  mockPushSubscriptions,
  resetMockPush,
} from '@/mocks/push'
import { scenarios } from '@/mocks/scenarios'
import { server } from '@/mocks/node'
import { adminToken, childToken, guardianToken } from '@/mocks/token'

// apiClient 를 거치지 않고 fetch 로 직접 부른다.
const BASE = window.location.origin
const ENDPOINT = 'https://fcm.googleapis.com/fcm/send/example'

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}
const P256DH = base64Url(Uint8Array.from([4, ...new Array<number>(64).fill(7)]))
const AUTH = base64Url(new Uint8Array(16).fill(3))

const validBody = (endpoint = ENDPOINT) => ({
  endpoint,
  keys: { p256dh: P256DH, auth: AUTH },
})

function call(method: string, path: string, token?: string, body?: unknown) {
  return fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

describe('푸시 MSW 핸들러', () => {
  it('아이와 보호자 토큰이면 공개키를 준다', async () => {
    for (const token of [childToken(10), guardianToken(1)]) {
      const response = await call('GET', '/api/push/public-key', token)
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({
        publicKey: MOCK_VAPID_PUBLIC_KEY,
      })
    }
  })

  it('관리자 토큰은 403, 토큰이 없으면 401 이다', async () => {
    const admin = await call('GET', '/api/push/public-key', adminToken())
    expect(admin.status).toBe(403)
    expect((await admin.json()).code).toBe('FORBIDDEN')
    const none = await call('GET', '/api/push/public-key')
    expect(none.status).toBe(401)
    expect((await none.json()).code).toBe('UNAUTHORIZED')
  })

  it('올바른 구독은 204 로 저장하고 같은 endpoint 는 주인을 바꾼다', async () => {
    const asChild = await call(
      'PUT',
      '/api/push/subscriptions',
      childToken(10),
      validBody(),
    )
    expect(asChild.status).toBe(204)
    expect(mockPushSubscriptions().get(ENDPOINT)).toEqual({
      role: 'CHILD',
      userId: 10,
    })

    await call('PUT', '/api/push/subscriptions', guardianToken(1), validBody())
    expect(mockPushSubscriptions().get(ENDPOINT)).toEqual({
      role: 'GUARDIAN',
      userId: 1,
    })
    expect(mockPushSubscriptions().size).toBe(1)
  })

  it('키 형식이 틀리면 400 INVALID_INPUT 이다', async () => {
    const badKey = await call(
      'PUT',
      '/api/push/subscriptions',
      childToken(10),
      { endpoint: ENDPOINT, keys: { p256dh: 'abc', auth: AUTH } },
    )
    expect(badKey.status).toBe(400)
    const body = await badKey.json()
    expect(body.code).toBe('INVALID_INPUT')
    expect(body.errors[0].field).toBe('keys.p256dh')

    const badEndpoint = await call(
      'PUT',
      '/api/push/subscriptions',
      childToken(10),
      validBody('http://x'),
    )
    expect(badEndpoint.status).toBe(400)
    expect((await badEndpoint.json()).errors[0].field).toBe('endpoint')
    expect(mockPushSubscriptions().size).toBe(0)
  })

  it('DELETE 는 주인일 때만 지우고 항상 204 다', async () => {
    await call('PUT', '/api/push/subscriptions', childToken(10), validBody())

    const other = await call(
      'DELETE',
      '/api/push/subscriptions',
      guardianToken(1),
      { endpoint: ENDPOINT },
    )
    expect(other.status).toBe(204)
    expect(mockPushSubscriptions().has(ENDPOINT)).toBe(true)

    const owner = await call(
      'DELETE',
      '/api/push/subscriptions',
      childToken(10),
      { endpoint: ENDPOINT },
    )
    expect(owner.status).toBe(204)
    expect(mockPushSubscriptions().has(ENDPOINT)).toBe(false)

    const again = await call(
      'DELETE',
      '/api/push/subscriptions',
      childToken(10),
      { endpoint: ENDPOINT },
    )
    expect(again.status).toBe(204)
  })

  it('resetMockPush 는 저장한 구독을 지운다', async () => {
    await call('PUT', '/api/push/subscriptions', childToken(10), validBody())
    resetMockPush()
    expect(mockPushSubscriptions().size).toBe(0)
  })

  it('push-unavailable 시나리오는 공개키가 503 PUSH_UNAVAILABLE 이다', async () => {
    server.use(...scenarios['push-unavailable'])
    const response = await call('GET', '/api/push/public-key', childToken(10))
    expect(response.status).toBe(503)
    expect((await response.json()).code).toBe('PUSH_UNAVAILABLE')
  })

  it('push-error 시나리오는 구독 저장이 500 INTERNAL_ERROR 이다', async () => {
    server.use(...scenarios['push-error'])
    const response = await call(
      'PUT',
      '/api/push/subscriptions',
      childToken(10),
      validBody(),
    )
    expect(response.status).toBe(500)
    expect((await response.json()).code).toBe('INTERNAL_ERROR')
  })
})
