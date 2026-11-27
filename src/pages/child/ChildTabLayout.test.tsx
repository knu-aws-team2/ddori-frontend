import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { routes } from '@/app/routes'
import { alertKeys } from '@/entities/alert/api'
import { markAlertRedirected } from '@/entities/alert/redirected'
import { server } from '@/mocks/node'
import { childToken } from '@/mocks/token'
import { clearAccessToken, setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

// 기본 목데이터에는 응답 전 지진 알림(5번)이 있어 재난 중(학습 잠김)이다.
// 홈으로 한 번 보내는 이동이 끼지 않도록 이미 보낸 기록을 남긴다.
beforeEach(() => {
  setAccessToken(childToken())
  markAlertRedirected(5)
})
afterEach(() => clearAccessToken())

const ALERTS = '/api/children/me/alerts'
const FIRST_SCREEN = { timeout: 5000 }

function menu() {
  return within(screen.getByRole('navigation', { name: '아이 메뉴' }))
}

describe('아이 탭바의 학습 잠금 표시', () => {
  it('재난 중이면 학습 탭에 자물쇠를 붙이고 잠긴 까닭을 읽어 준다', async () => {
    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })
    const learn = await menu().findByRole(
      'link',
      { name: '학습, 재난 중이라 잠겨 있어요' },
      FIRST_SCREEN,
    )
    expect(learn).toHaveAttribute('data-locked')
    expect(menu().getByRole('link', { name: '홈' })).not.toHaveAttribute(
      'data-locked',
    )
  })

  it('잠긴 학습 탭을 누르면 옮겨 가지 않고 말풍선으로 까닭을 알려 준다', async () => {
    const user = userEvent.setup()
    const { router } = renderWithProviders(routes, {
      initialEntries: ['/child/shelter'],
    })
    await user.click(
      await menu().findByRole(
        'link',
        { name: '학습, 재난 중이라 잠겨 있어요' },
        FIRST_SCREEN,
      ),
    )
    expect(router.state.location.pathname).toBe('/child/shelter')
    expect(document.querySelector('[data-lock-notice]')).toHaveTextContent(
      '재난이 끝나면 다시 배울 수 있어요',
    )
  })

  it('알림 화면에서 잠긴 학습 탭을 눌러도 따라 해요 체크가 남는다', async () => {
    const user = userEvent.setup()
    renderWithProviders(routes, { initialEntries: ['/child'] })
    const follow = await screen.findByRole(
      'region',
      { name: '따라 해요' },
      FIRST_SCREEN,
    )
    const first = within(follow).getAllByRole('button')[0]!
    await user.click(first)
    expect(first).toHaveAttribute('aria-pressed', 'true')
    await user.click(
      menu().getByRole('link', { name: '학습, 재난 중이라 잠겨 있어요' }),
    )
    // 홈을 새로 그리지 않아 같은 버튼이 체크된 채로 남는다.
    expect(within(follow).getAllByRole('button')[0]).toBe(first)
    expect(first).toHaveAttribute('aria-pressed', 'true')
  })

  it('알림 목록을 다시 받아 비어 있으면 학습 탭의 잠금을 푼다', async () => {
    const { queryClient } = renderWithProviders(routes, {
      initialEntries: ['/child/shelter'],
    })
    await menu().findByRole(
      'link',
      { name: '학습, 재난 중이라 잠겨 있어요' },
      FIRST_SCREEN,
    )
    server.use(http.get(ALERTS, () => HttpResponse.json([])))
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: alertKeys.childList() })
    })
    const learn = await menu().findByRole('link', { name: '학습' })
    expect(learn).not.toHaveAttribute('data-locked')
  })
})
