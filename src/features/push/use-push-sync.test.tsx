import { QueryClientProvider } from '@tanstack/react-query'
import { act, render, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { StrictMode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '@/shared/lib/query-client'
import { routes } from '@/app/routes'
import { setPushEnvironment } from '@/features/push/environment'
import { resetPushSyncMemory } from '@/features/push/use-push-sync'
import { server } from '@/mocks/node'
import { MOCK_VAPID_PUBLIC_KEY, mockPushSubscriptions } from '@/mocks/push'
import { createFakePushEnvironment } from '@/mocks/push-environment'
import { adminToken, childToken, guardianToken } from '@/mocks/token'
import { setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

beforeEach(() => {
  resetPushSyncMemory()
})

afterEach(() => {
  server.events.removeAllListeners()
})

function putCounter() {
  const counter = { count: 0, keyGets: 0 }
  server.events.on('request:start', ({ request }) => {
    if (
      request.method === 'GET' &&
      request.url.endsWith('/api/push/public-key')
    )
      counter.keyGets += 1
    if (
      request.method === 'PUT' &&
      request.url.endsWith('/api/push/subscriptions')
    )
      counter.count += 1
  })
  return counter
}

describe('usePushSync', () => {
  it('권한이 있으면 아이로 로그인했을 때 구독을 한 번만 등록한다', async () => {
    const env = createFakePushEnvironment({ permission: 'granted' })
    setPushEnvironment(env)
    setAccessToken(childToken(10))
    const puts = putCounter()
    renderWithProviders(routes, { initialEntries: ['/child/learn'] })
    await waitFor(() => expect(mockPushSubscriptions().size).toBe(1))
    expect([...mockPushSubscriptions().values()][0]).toEqual({
      role: 'CHILD',
      userId: 10,
    })
    expect(puts.count).toBe(1)
  })

  it('StrictMode 에서도 한 번만 등록한다', async () => {
    setPushEnvironment(createFakePushEnvironment({ permission: 'granted' }))
    setAccessToken(childToken(10))
    const puts = putCounter()
    const queryClient = createQueryClient()
    render(
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <RouterProvider
            router={createMemoryRouter(routes, {
              initialEntries: ['/child/learn'],
            })}
          />
        </QueryClientProvider>
      </StrictMode>,
    )
    await waitFor(() => expect(mockPushSubscriptions().size).toBe(1))
    expect(puts.count).toBe(1)
  })

  it('다른 사용자로 바뀌면 새 토큰으로 같은 기기를 다시 등록한다', async () => {
    const env = createFakePushEnvironment({ permission: 'granted' })
    setPushEnvironment(env)
    setAccessToken(childToken(10))
    renderWithProviders(routes, { initialEntries: ['/child/learn'] })
    await waitFor(() => expect(mockPushSubscriptions().size).toBe(1))
    const endpoint = [...mockPushSubscriptions().keys()][0]
    act(() => setAccessToken(guardianToken(1)))
    await waitFor(() =>
      expect(mockPushSubscriptions().get(endpoint)).toEqual({
        role: 'GUARDIAN',
        userId: 1,
      }),
    )
    expect(env.subscribeCalls).toBe(1)
  })

  it('관리자 토큰이면 등록하지 않는다', async () => {
    const env = createFakePushEnvironment({ permission: 'granted' })
    setPushEnvironment(env)
    setAccessToken(adminToken(1))
    const puts = putCounter()
    renderWithProviders(routes, { initialEntries: ['/admin'] })
    await new Promise((r) => setTimeout(r, 100))
    expect(puts.count).toBe(0)
    expect(puts.keyGets).toBe(0)
    expect(env.subscribeCalls).toBe(0)
  })

  it('권한이 default 면 등록하지 않는다', async () => {
    const env = createFakePushEnvironment({ permission: 'default' })
    setPushEnvironment(env)
    setAccessToken(childToken(10))
    const puts = putCounter()
    renderWithProviders(routes, { initialEntries: ['/child/learn'] })
    await new Promise((r) => setTimeout(r, 100))
    expect(puts.count).toBe(0)
    expect(env.subscribeCalls).toBe(0)
  })

  it('저장에 실패하면 조용히 넘기고 다음 토큰 변경 때 다시 시도한다', async () => {
    setPushEnvironment(createFakePushEnvironment({ permission: 'granted' }))
    server.use(
      http.put(
        '/api/push/subscriptions',
        () => new HttpResponse(null, { status: 503 }),
        { once: true },
      ),
    )
    setAccessToken(childToken(10))
    const puts = putCounter()
    renderWithProviders(routes, { initialEntries: ['/child/learn'] })
    await waitFor(() => expect(puts.count).toBe(1))
    expect(mockPushSubscriptions().size).toBe(0)
    act(() => setAccessToken(childToken(11)))
    await waitFor(() => expect(mockPushSubscriptions().size).toBe(1))
  })

  it('공개키를 기다리는 사이 토큰이 바뀌면 새 토큰으로 한 번만 등록한다', async () => {
    setPushEnvironment(createFakePushEnvironment({ permission: 'granted' }))
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    let keyRequested = false
    server.use(
      http.get('/api/push/public-key', async () => {
        keyRequested = true
        await gate
        return HttpResponse.json({ publicKey: MOCK_VAPID_PUBLIC_KEY })
      }),
    )
    const auths: (string | null)[] = []
    server.events.on('request:start', ({ request }) => {
      if (
        request.method === 'PUT' &&
        request.url.endsWith('/api/push/subscriptions')
      )
        auths.push(request.headers.get('authorization'))
    })
    const first = childToken(10)
    const second = childToken(11)
    setAccessToken(first)
    renderWithProviders(routes, { initialEntries: ['/child/learn'] })
    await waitFor(() => expect(keyRequested).toBe(true))
    act(() => setAccessToken(second))
    release()
    await waitFor(() => expect(mockPushSubscriptions().size).toBe(1))
    await new Promise((r) => setTimeout(r, 100))
    expect(auths).toEqual([`Bearer ${second}`])
    expect([...mockPushSubscriptions().values()][0]).toEqual({
      role: 'CHILD',
      userId: 11,
    })
  })
})

describe('usePushSync: 화면이 다시 보일 때 (#121)', () => {
  /** 휴대폰 설정에 다녀온 것처럼 화면을 숨겼다가 다시 보이게 한다. */
  function comeBack() {
    const visibility = vi.spyOn(document, 'visibilityState', 'get')
    visibility.mockReturnValue('hidden')
    act(() => {
      window.dispatchEvent(new Event('visibilitychange'))
    })
    visibility.mockReturnValue('visible')
    act(() => {
      window.dispatchEvent(new Event('visibilitychange'))
    })
  }

  it('거절했다가 밖에서 허용하고 돌아오면, 알림 켜기를 누르지 않아도 구독을 등록한다', async () => {
    const env = createFakePushEnvironment({ permission: 'denied' })
    setPushEnvironment(env)
    setAccessToken(childToken(10))
    renderWithProviders(routes, { initialEntries: ['/child/learn'] })
    await act(() => Promise.resolve())
    expect(mockPushSubscriptions().size).toBe(0)

    env.setPermission('granted')
    comeBack()

    await waitFor(() => expect(mockPushSubscriptions().size).toBe(1))
    expect(env.current()).not.toBeNull()
  })

  it('권한이 그대로면 돌아와도 공개키나 구독을 다시 부르지 않는다', async () => {
    const env = createFakePushEnvironment({ permission: 'granted' })
    setPushEnvironment(env)
    setAccessToken(childToken(10))
    const puts = putCounter()
    renderWithProviders(routes, { initialEntries: ['/child/learn'] })
    await waitFor(() => expect(puts.count).toBe(1))
    const keyGets = puts.keyGets

    comeBack()
    await act(() => Promise.resolve())

    expect(puts.count).toBe(1)
    expect(puts.keyGets).toBe(keyGets)
  })
})
