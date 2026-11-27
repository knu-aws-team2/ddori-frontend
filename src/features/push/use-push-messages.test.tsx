import { act, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/routes'
import { alertKeys } from '@/entities/alert/api'
import { homePathFor } from '@/entities/session'
import { setPushEnvironment } from '@/features/push/environment'
import { server } from '@/mocks/node'
import { createFakePushEnvironment } from '@/mocks/push-environment'
import { childToken, guardianToken } from '@/mocks/token'
import { setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

afterEach(() => {
  server.events.removeAllListeners()
})

function setup(token: string, path: string) {
  const env = createFakePushEnvironment({ permission: 'default' })
  setPushEnvironment(env)
  setAccessToken(token)
  const view = renderWithProviders(routes, { initialEntries: [path] })
  return { env, ...view }
}

describe('usePushMessages', () => {
  it('아이 화면에서 ddori:push 를 받으면 10초를 기다리지 않고 알림 목록을 다시 부른다', async () => {
    let listCalls = 0
    server.events.on('request:start', ({ request }) => {
      if (request.url.endsWith('/api/children/me/alerts')) listCalls += 1
    })
    const { env } = setup(childToken(10), '/child/learn')
    await waitFor(() => expect(listCalls).toBeGreaterThan(0))
    const before = listCalls
    act(() =>
      env.emitMessage({
        kind: 'ddori:push',
        type: 'alert-received',
        alertId: 7,
      }),
    )
    await waitFor(() => expect(listCalls).toBeGreaterThan(before))
  })

  it('아이 화면에서는 목록과 해당 알림 상세를 무효화한다', async () => {
    const { env, queryClient } = setup(childToken(10), '/child/learn')
    const spy = vi.spyOn(queryClient, 'invalidateQueries')
    act(() =>
      env.emitMessage({
        kind: 'ddori:push',
        type: 'alert-received',
        alertId: 7,
      }),
    )
    expect(spy).toHaveBeenCalledWith({ queryKey: alertKeys.childList() })
    expect(spy).toHaveBeenCalledWith({ queryKey: alertKeys.childDetail(7) })
    expect(spy).not.toHaveBeenCalledWith({ queryKey: alertKeys.guardianList() })
  })

  it('보호자 화면에서 ddori:push 를 받으면 guardianList 를 무효화한다', async () => {
    const { env, queryClient } = setup(guardianToken(1), '/guardian/history')
    const spy = vi.spyOn(queryClient, 'invalidateQueries')
    act(() =>
      env.emitMessage({
        kind: 'ddori:push',
        type: 'reply-changed',
        alertId: 7,
      }),
    )
    expect(spy).toHaveBeenCalledWith({ queryKey: alertKeys.guardianList() })
    expect(spy).not.toHaveBeenCalledWith({ queryKey: alertKeys.childList() })
  })

  it('ddori:navigate 를 받으면 그 경로로 옮긴다', async () => {
    const { env, router } = setup(childToken(10), '/child/learn')
    act(() =>
      env.emitMessage({ kind: 'ddori:navigate', url: '/child/shelter' }),
    )
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/child/shelter'),
    )
  })

  it('허용 밖 url 은 / 로 가고 / 는 역할 홈으로 이어진다', async () => {
    const { env, router } = setup(childToken(10), '/child/shelter')
    act(() =>
      env.emitMessage({
        kind: 'ddori:navigate',
        url: 'https://evil.example/x',
      }),
    )
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(homePathFor('CHILD')),
    )
  })

  it('모양이 틀린 메시지는 무시한다', async () => {
    const { env, router, queryClient } = setup(childToken(10), '/child/learn')
    const spy = vi.spyOn(queryClient, 'invalidateQueries')
    act(() => {
      env.emitMessage(null)
      env.emitMessage('x')
      env.emitMessage({ kind: 'ddori:push', type: 'nope', alertId: 1 })
      env.emitMessage({
        kind: 'ddori:push',
        type: 'alert-received',
        alertId: '1',
      })
      env.emitMessage({ kind: 'other' })
    })
    expect(spy).not.toHaveBeenCalled()
    expect(router.state.location.pathname).toBe('/child/learn')
  })
})
