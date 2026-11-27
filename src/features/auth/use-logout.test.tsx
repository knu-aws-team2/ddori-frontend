import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { savePushSubscription } from '@/entities/push/api'
import { useLogout } from '@/features/auth/use-logout'
import { setPushEnvironment } from '@/features/push/environment'
import { toSubscriptionBody } from '@/features/push/subscription'
import { server } from '@/mocks/node'
import { mockPushSubscriptions } from '@/mocks/push'
import { createFakePushEnvironment } from '@/mocks/push-environment'
import { childToken } from '@/mocks/token'
import { getAccessToken, setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

function LogoutButton() {
  const logout = useLogout()
  return (
    <button type="button" onClick={logout}>
      로그아웃
    </button>
  )
}

async function renderSubscribed() {
  const env = createFakePushEnvironment({ subscribed: true })
  setPushEnvironment(env)
  setAccessToken(childToken(10))
  const sub = env.current()!
  await savePushSubscription(toSubscriptionBody(sub))
  renderWithProviders([{ path: '/', element: <LogoutButton /> }])
  return { env, endpoint: sub.endpoint }
}

describe('useLogout', () => {
  it('토큰은 바로 지우고 옛 토큰으로 서버 구독을 지운다', async () => {
    const { endpoint, env } = await renderSubscribed()
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: '로그아웃' }))
    expect(getAccessToken()).toBeNull()
    await waitFor(() =>
      expect(mockPushSubscriptions().has(endpoint)).toBe(false),
    )
    expect(env.unsubscribeCalls).toBe(0)
  })

  it('서버 구독 삭제가 실패하면 브라우저 구독을 끊는다', async () => {
    server.use(
      http.delete('/api/push/subscriptions', () => HttpResponse.error()),
    )
    const { env } = await renderSubscribed()
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: '로그아웃' }))
    expect(getAccessToken()).toBeNull()
    await waitFor(() => expect(env.unsubscribeCalls).toBe(1))
  })
})
