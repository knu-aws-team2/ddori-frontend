import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { pushPublicKeyQuery, savePushSubscription } from '@/entities/push/api'
import { MOCK_VAPID_PUBLIC_KEY, mockPushSubscriptions } from '@/mocks/push'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { childToken } from '@/mocks/token'
import { setAccessToken } from '@/shared/api/access-token'
import { ErrorCode, hasErrorCode } from '@/shared/api/api-error'

const ENDPOINT = 'https://fcm.googleapis.com/fcm/send/example'
const b64 = (bytes: number[]) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

describe('푸시 API', () => {
  it('savePushSubscription 은 204 를 받으면 resolve 한다', async () => {
    setAccessToken(childToken(10))
    await expect(
      savePushSubscription({
        endpoint: ENDPOINT,
        keys: {
          p256dh: b64([4, ...new Array<number>(64).fill(1)]),
          auth: b64(new Array<number>(16).fill(2)),
        },
      }),
    ).resolves.toBeUndefined()
    expect(mockPushSubscriptions().has(ENDPOINT)).toBe(true)
  })

  it('공개키를 문자열로 돌려준다', async () => {
    setAccessToken(childToken(10))
    const client = new QueryClient()
    await expect(client.fetchQuery(pushPublicKeyQuery())).resolves.toBe(
      MOCK_VAPID_PUBLIC_KEY,
    )
  })

  it('공개키가 503 이면 PUSH_UNAVAILABLE ApiError 로 reject 한다', async () => {
    setAccessToken(childToken(10))
    server.use(...scenarios['push-unavailable'])
    const client = new QueryClient()
    const error = await client.fetchQuery(pushPublicKeyQuery()).then(
      () => null,
      (e: unknown) => e,
    )
    expect(hasErrorCode(error, ErrorCode.PUSH_UNAVAILABLE)).toBe(true)
  })
})
