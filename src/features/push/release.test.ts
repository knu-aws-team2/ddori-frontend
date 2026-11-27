import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'
import { savePushSubscription } from '@/entities/push/api'
import { setPushEnvironment } from '@/features/push/environment'
import { releasePushSubscription } from '@/features/push/release'
import { toSubscriptionBody } from '@/features/push/subscription'
import { server } from '@/mocks/node'
import { mockPushSubscriptions } from '@/mocks/push'
import { createFakePushEnvironment } from '@/mocks/push-environment'
import { adminToken, childToken } from '@/mocks/token'
import { clearAccessToken, setAccessToken } from '@/shared/api/access-token'

async function setup(options: Parameters<typeof createFakePushEnvironment>[0]) {
  const env = createFakePushEnvironment(options)
  setPushEnvironment(env)
  const token = childToken(10)
  setAccessToken(token)
  const sub = env.current()
  if (sub) await savePushSubscription(toSubscriptionBody(sub))
  clearAccessToken()
  return { env, token, sub }
}

describe('releasePushSubscription', () => {
  afterEach(() => clearAccessToken())

  it('구독이 있으면 넘긴 토큰으로 서버 구독을 지우고 브라우저 구독은 둔다', async () => {
    const { env, token, sub } = await setup({ subscribed: true })
    expect(mockPushSubscriptions().has(sub!.endpoint)).toBe(true)
    await releasePushSubscription(token)
    expect(mockPushSubscriptions().has(sub!.endpoint)).toBe(false)
    expect(env.unsubscribeCalls).toBe(0)
  })

  it('DELETE 가 네트워크 오류면 브라우저 구독을 끊는다', async () => {
    server.use(
      http.delete('/api/push/subscriptions', () => HttpResponse.error()),
    )
    const { env, token } = await setup({ subscribed: true })
    await expect(releasePushSubscription(token)).resolves.toBeUndefined()
    expect(env.unsubscribeCalls).toBe(1)
  })

  it('DELETE 가 5xx 여도 브라우저 구독을 끊는다', async () => {
    server.use(
      http.delete(
        '/api/push/subscriptions',
        () => new HttpResponse(null, { status: 503 }),
      ),
    )
    const { env, token } = await setup({ subscribed: true })
    await releasePushSubscription(token)
    expect(env.unsubscribeCalls).toBe(1)
  })

  it('구독이 없으면 DELETE 를 보내지 않는다', async () => {
    let calls = 0
    server.use(
      http.delete('/api/push/subscriptions', () => {
        calls += 1
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const { token } = await setup({ subscribed: false })
    await releasePushSubscription(token)
    expect(calls).toBe(0)
  })

  it('토큰이 없으면 아무것도 하지 않는다', async () => {
    const { env } = await setup({ subscribed: true })
    await releasePushSubscription(null)
    expect(env.unsubscribeCalls).toBe(0)
    expect(mockPushSubscriptions().size).toBe(1)
  })

  it('지원하지 않는 환경이면 서버 구독도 브라우저 구독도 건드리지 않는다', async () => {
    const { env, token, sub } = await setup({
      support: 'unsupported',
      subscribed: true,
    })
    await releasePushSubscription(token)
    expect(mockPushSubscriptions().has(sub!.endpoint)).toBe(true)
    expect(env.unsubscribeCalls).toBe(0)
  })

  it('서비스 워커 등록이 없으면 DELETE 를 보내지 않는다', async () => {
    const requests: string[] = []
    const onStart = ({ request }: { request: Request }) => {
      if (request.method === 'DELETE') requests.push(request.url)
    }
    server.events.on('request:start', onStart)
    const { token } = await setup({ registration: false })
    await expect(releasePushSubscription(token)).resolves.toBeUndefined()
    server.events.removeListener('request:start', onStart)
    expect(requests).toHaveLength(0)
  })

  it('DELETE 가 4xx 여도 브라우저 구독을 끊는다', async () => {
    server.use(
      http.delete(
        '/api/push/subscriptions',
        () => new HttpResponse(null, { status: 403 }),
      ),
    )
    const { env, token } = await setup({ subscribed: true })
    await releasePushSubscription(token)
    expect(env.unsubscribeCalls).toBe(1)
  })

  it('DELETE 가 실패하는 동안 다시 로그인했으면 새 구독을 끊지 않는다', async () => {
    server.use(
      http.delete('/api/push/subscriptions', () => {
        // 응답이 늦게 실패하는 사이 다음 세션이 로그인한 상황.
        setAccessToken(childToken(11))
        return new HttpResponse(null, { status: 503 })
      }),
    )
    const { env, token } = await setup({ subscribed: true })
    await releasePushSubscription(token)
    expect(env.unsubscribeCalls).toBe(0)
  })

  it('관리자 토큰이면 DELETE 를 보내지 않고 브라우저 구독도 건드리지 않는다', async () => {
    const requests: string[] = []
    const onStart = ({ request }: { request: Request }) => {
      if (request.method === 'DELETE') requests.push(request.url)
    }
    server.events.on('request:start', onStart)
    const { env } = await setup({ subscribed: true })
    await releasePushSubscription(adminToken(1))
    server.events.removeListener('request:start', onStart)
    expect(requests).toHaveLength(0)
    expect(env.unsubscribeCalls).toBe(0)
  })
})
