import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RouteErrorPage } from '@/app/RouteErrorPage'
import { routes } from '@/app/routes'
import { renderWithProviders } from '@/shared/test/render-with-providers'

describe('역할별 경로', () => {
  it.each([
    ['/child', '아이 화면'],
    ['/guardian', '보호자 화면'],
    ['/admin', '관리자 화면'],
  ])('%s 에서 %s 제목을 보여 준다', (path, title) => {
    renderWithProviders(routes, { initialEntries: [path] })
    expect(
      screen.getByRole('heading', { level: 1, name: title }),
    ).toBeInTheDocument()
  })

  it('/ 에서 세 역할 화면으로 가는 링크를 보여 준다', () => {
    renderWithProviders(routes, { initialEntries: ['/'] })
    expect(
      screen.getByRole('heading', { level: 1, name: '또리' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '아이 화면' })).toHaveAttribute(
      'href',
      '/child',
    )
    expect(screen.getByRole('link', { name: '보호자 화면' })).toHaveAttribute(
      'href',
      '/guardian',
    )
    expect(screen.getByRole('link', { name: '관리자 화면' })).toHaveAttribute(
      'href',
      '/admin',
    )
  })

  it.each(['/없는-경로', '/guardian/unknown'])(
    '%s 는 404 화면을 보여 준다',
    (path) => {
      renderWithProviders(routes, { initialEntries: [path] })
      expect(
        screen.getByRole('heading', {
          level: 1,
          name: '페이지를 찾을 수 없어요',
        }),
      ).toBeInTheDocument()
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
    expect(
      screen.getByRole('heading', { level: 1, name: '문제가 생겼어요' }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/boom/)).not.toBeInTheDocument()
  })
})
