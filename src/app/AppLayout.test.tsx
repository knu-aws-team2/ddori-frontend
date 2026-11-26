import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AppLayout } from '@/app/AppLayout'
import { RouteErrorPage } from '@/app/RouteErrorPage'
import { routes } from '@/app/routes'
import { childToken, guardianToken } from '@/mocks/token'
import { setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

function frameOf(element: HTMLElement) {
  return element.closest('[data-app-frame]')
}

describe('AppLayout', () => {
  // /child, /guardian 은 경로 보호(#29) 뒤에 있어서 그 역할의 토큰을 넣고 연다.
  it.each([
    ['/child', '아이 화면', childToken()],
    ['/guardian', '보호자 화면', guardianToken()],
    ['/login', '보호자 로그인', null],
    ['/없는-경로', '페이지를 찾을 수 없어요', null],
  ])('%s 화면을 폰 프레임 안에 그린다', (path, title, token) => {
    if (token) setAccessToken(token)
    renderWithProviders(routes, { initialEntries: [path] })
    const heading = screen.getByRole('heading', { level: 1, name: title })
    const frame = frameOf(heading)
    expect(frame).not.toBeNull()
    expect(frame).toHaveClass('max-w-app', 'mx-auto', 'px-gutter')
  })

  it('화면에서 오류가 나도 오류 화면을 폰 프레임 안에 그린다', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const Boom = () => {
      throw new Error('boom')
    }
    renderWithProviders(
      [
        {
          path: '/',
          element: <AppLayout />,
          children: [
            {
              errorElement: <RouteErrorPage />,
              children: [{ path: 'boom', element: <Boom /> }],
            },
          ],
        },
      ],
      { initialEntries: ['/boom'] },
    )
    const heading = screen.getByRole('heading', {
      level: 1,
      name: '문제가 생겼어요',
    })
    expect(frameOf(heading)).not.toBeNull()
  })
})
