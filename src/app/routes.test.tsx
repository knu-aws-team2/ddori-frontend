import { act, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RouteErrorPage } from '@/app/RouteErrorPage'
import { routes } from '@/app/routes'
import { childToken, createMockToken, guardianToken } from '@/mocks/token'
import { clearAccessToken, setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

function expectHeading(name: string) {
  expect(screen.getByRole('heading', { level: 1, name })).toBeInTheDocument()
}

function renderAt(path: string) {
  return renderWithProviders(routes, { initialEntries: [path] })
}

function currentPath(router: ReturnType<typeof renderAt>['router']) {
  const { pathname, search } = router.state.location
  return `${pathname}${search}`
}

describe('화면 경로', () => {
  describe('로그인하지 않았을 때', () => {
    it.each([
      ['/', '또리'],
      ['/login', '보호자 로그인'],
      ['/login?role=child', '아이 로그인'],
      ['/login?role=guardian', '보호자 로그인'],
      ['/signup', '보호자 회원가입'],
    ])('%s 에서 %s 제목을 보여 준다', (path, title) => {
      renderAt(path)
      expectHeading(title)
    })

    it.each([
      '/guardian',
      '/guardian/history',
      '/guardian/shelter',
      '/guardian/settings',
      '/guardian/unknown',
      '/signup/done',
    ])('%s 는 보호자 로그인 화면으로 보낸다', (path) => {
      const { router } = renderAt(path)
      expectHeading('보호자 로그인')
      expect(currentPath(router)).toBe('/login')
    })

    it.each(['/child', '/child/learn', '/child/shelter', '/child/unknown'])(
      '%s 는 아이 로그인 화면으로 보낸다',
      (path) => {
        const { router } = renderAt(path)
        expectHeading('아이 로그인')
        expect(currentPath(router)).toBe('/login?role=child')
      },
    )

    it('/ 에서 아이, 보호자 화면으로 가는 링크를 보여 준다', () => {
      renderAt('/')
      expect(screen.getByRole('link', { name: '아이 화면' })).toHaveAttribute(
        'href',
        '/child',
      )
      expect(screen.getByRole('link', { name: '보호자 화면' })).toHaveAttribute(
        'href',
        '/guardian',
      )
    })
  })

  describe('보호자로 로그인했을 때', () => {
    it.each([
      ['/guardian', '보호자 화면'],
      ['/guardian/history', '기록'],
      ['/guardian/shelter', '대피처'],
      ['/guardian/settings', '설정'],
      ['/signup/done', '가입 완료'],
    ])('%s 에서 %s 제목을 보여 준다', (path, title) => {
      setAccessToken(guardianToken())
      renderAt(path)
      expectHeading(title)
    })

    it.each([
      '/',
      '/login',
      '/login?role=child',
      '/signup',
      '/child',
      '/child/learn',
      '/child/unknown',
    ])('%s 는 보호자 화면으로 보낸다', (path) => {
      setAccessToken(guardianToken())
      const { router } = renderAt(path)
      expectHeading('보호자 화면')
      expect(currentPath(router)).toBe('/guardian')
    })
  })

  describe('아이로 로그인했을 때', () => {
    it.each([
      ['/child', '아이 화면'],
      ['/child/learn', '학습'],
      ['/child/shelter', '대피소'],
    ])('%s 에서 %s 제목을 보여 준다', (path, title) => {
      setAccessToken(childToken())
      renderAt(path)
      expectHeading(title)
    })

    it.each([
      '/',
      '/login',
      '/login?role=child',
      '/signup',
      '/signup/done',
      '/guardian',
      '/guardian/settings',
    ])('%s 는 아이 화면으로 보낸다', (path) => {
      setAccessToken(childToken())
      const { router } = renderAt(path)
      expectHeading('아이 화면')
      expect(currentPath(router)).toBe('/child')
    })
  })

  it.each([
    [
      '만료된 토큰',
      createMockToken({ sub: '1', role: 'GUARDIAN' }, { expiresInSeconds: -1 }),
    ],
    ['모르는 역할', createMockToken({ sub: '1', role: 'ADMIN' })],
    ['손상된 토큰', 'not-a-jwt'],
  ])('%s 은 로그인하지 않은 것으로 본다', (_, token) => {
    setAccessToken(token)
    renderAt('/guardian')
    expectHeading('보호자 로그인')
  })

  it('화면에 있는 동안 토큰이 지워지면(401) 그 역할의 로그인 화면으로 간다', () => {
    setAccessToken(childToken())
    const { router } = renderAt('/child/learn')
    expectHeading('학습')
    act(() => clearAccessToken())
    expectHeading('아이 로그인')
    expect(currentPath(router)).toBe('/login?role=child')
  })

  it('화면에 있는 동안 토큰이 만료되면 로그인 화면으로 간다', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    setAccessToken(
      createMockToken({ sub: '1', role: 'GUARDIAN' }, { expiresInSeconds: 60 }),
    )
    const { router } = renderAt('/guardian')
    expectHeading('보호자 화면')
    act(() => vi.advanceTimersByTime(60_000))
    expectHeading('보호자 로그인')
    expect(currentPath(router)).toBe('/login')
  })

  it.each(['/없는-경로', '/admin'])('%s 는 404 화면을 보여 준다', (path) => {
    renderAt(path)
    expectHeading('페이지를 찾을 수 없어요')
    expect(screen.getByRole('link', { name: '처음으로' })).toHaveAttribute(
      'href',
      '/',
    )
  })

  it.each([
    ['/child/unknown', childToken],
    ['/guardian/unknown', guardianToken],
  ])('로그인한 역할의 %s 는 404 화면을 보여 준다', (path, token) => {
    setAccessToken(token())
    renderAt(path)
    expectHeading('페이지를 찾을 수 없어요')
  })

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
