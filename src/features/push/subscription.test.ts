import { describe, expect, it } from 'vitest'
import { savePushSubscription } from '@/entities/push/api'
import { createFakePushEnvironment } from '@/mocks/push-environment'
import { MOCK_VAPID_PUBLIC_KEY } from '@/mocks/push'
import { childToken } from '@/mocks/token'
import { setAccessToken } from '@/shared/api/access-token'
import {
  ensureSubscription,
  toSubscriptionBody,
  urlBase64ToUint8Array,
} from './subscription'

const OTHER_KEY =
  'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM'

async function registrationOf(
  env: ReturnType<typeof createFakePushEnvironment>,
) {
  const registration = await env.getRegistration()
  if (!registration) throw new Error('registration 없음')
  return registration
}

describe('urlBase64ToUint8Array', () => {
  it('base64url 을 바이트로 바꾼다', () => {
    expect(Array.from(urlBase64ToUint8Array('AQID'))).toEqual([1, 2, 3])
  })
})

describe('ensureSubscription', () => {
  it('같은 키의 구독은 그대로 쓴다', async () => {
    const env = createFakePushEnvironment({
      permission: 'granted',
      subscribed: true,
    })
    const before = env.current()
    const sub = await ensureSubscription(
      await registrationOf(env),
      MOCK_VAPID_PUBLIC_KEY,
    )
    expect(sub).toBe(before)
    expect(env.subscribeCalls).toBe(0)
    expect(env.unsubscribeCalls).toBe(0)
  })

  it('키가 다르면 끊고 새로 구독한다', async () => {
    const env = createFakePushEnvironment({
      permission: 'granted',
      subscribed: true,
    })
    const oldEndpoint = env.current()?.endpoint
    const sub = await ensureSubscription(await registrationOf(env), OTHER_KEY)
    expect(env.unsubscribeCalls).toBe(1)
    expect(sub.endpoint).not.toBe(oldEndpoint)
    expect(env.current()).toBe(sub)
  })

  it('구독이 없으면 새로 구독한다', async () => {
    const env = createFakePushEnvironment({ permission: 'granted' })
    const sub = await ensureSubscription(
      await registrationOf(env),
      MOCK_VAPID_PUBLIC_KEY,
    )
    expect(env.unsubscribeCalls).toBe(0)
    expect(env.current()).toBe(sub)
    expect(sub.endpoint).toMatch(/^https:\/\/push\.example\.test\/sub\//)
  })

  it('공개키가 빈 문자열이면 오류를 던진다', async () => {
    const env = createFakePushEnvironment({ permission: 'granted' })
    await expect(
      ensureSubscription(await registrationOf(env), ''),
    ).rejects.toThrow(Error)
    expect(env.current()).toBeNull()
  })
})

describe('toSubscriptionBody', () => {
  it('endpoint 와 keys 를 돌려준다', async () => {
    const env = createFakePushEnvironment({
      permission: 'granted',
      subscribed: true,
    })
    const sub = env.current()!
    expect(toSubscriptionBody(sub)).toEqual({
      endpoint: sub.endpoint,
      keys: { p256dh: expect.any(String), auth: expect.any(String) },
    })
  })

  it('keys 가 없으면 오류를 던진다', () => {
    expect(() =>
      toSubscriptionBody({
        endpoint: 'https://push.example.test/sub/x',
        options: { applicationServerKey: null },
        toJSON: () => ({ endpoint: 'https://push.example.test/sub/x' }),
        unsubscribe: async () => true,
      }),
    ).toThrow(Error)
  })

  it('가짜 구독의 본문은 서버 검사를 통과한다', async () => {
    setAccessToken(childToken(10))
    const env = createFakePushEnvironment({
      permission: 'granted',
      subscribed: true,
    })
    await expect(
      savePushSubscription(toSubscriptionBody(env.current()!)),
    ).resolves.toBeUndefined()
  })
})
