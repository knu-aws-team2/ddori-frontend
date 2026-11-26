import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RouteErrorPage } from '@/app/RouteErrorPage'
import { routes } from '@/app/routes'
import { renderWithProviders } from '@/shared/test/render-with-providers'

function expectHeading(name: string) {
  expect(screen.getByRole('heading', { level: 1, name })).toBeInTheDocument()
}

describe('화면 경로', () => {
  it.each([
    ['/', '또리'],
    ['/login', '보호자 로그인'],
    ['/login?role=child', '아이 로그인'],
    ['/login?role=guardian', '보호자 로그인'],
    ['/signup', '보호자 회원가입'],
    ['/signup/done', '가입 완료'],
    ['/child', '아이 화면'],
    ['/child/learn', '학습'],
    ['/child/shelter', '대피소'],
    ['/guardian', '보호자 화면'],
    ['/guardian/history', '기록'],
    ['/guardian/shelter', '대피처'],
    ['/guardian/settings', '설정'],
  ])('%s 에서 %s 제목을 보여 준다', (path, title) => {
    renderWithProviders(routes, { initialEntries: [path] })
    expectHeading(title)
  })

  it('/ 에서 아이, 보호자 화면으로 가는 링크를 보여 준다', () => {
    renderWithProviders(routes, { initialEntries: ['/'] })
    expect(screen.getByRole('link', { name: '아이 화면' })).toHaveAttribute(
      'href',
      '/child',
    )
    expect(screen.getByRole('link', { name: '보호자 화면' })).toHaveAttribute(
      'href',
      '/guardian',
    )
  })

  it.each(['/없는-경로', '/admin', '/child/unknown', '/guardian/unknown'])(
    '%s 는 404 화면을 보여 준다',
    (path) => {
      renderWithProviders(routes, { initialEntries: [path] })
      expectHeading('페이지를 찾을 수 없어요')
      expect(screen.getByRole('link', { name: '처음으로' })).toHaveAttribute(
        'href',
        '/',
      )
    },
  )

  it('화면이 렌더링 중 오류를 내면 오류 화면을 보여 준다', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const Boom = () => {
      throw new Error('boom')
    }
    renderWithProviders(
      [
        {
          path: '/',
          errorElement: <RouteErrorPage />,
          children: [{ path: 'boom', element: <Boom /> }],
        },
      ],
      { initialEntries: ['/boom'] },
    )
    expectHeading('문제가 생겼어요')
    expect(screen.queryByText(/boom/)).not.toBeInTheDocument()
  })
})
