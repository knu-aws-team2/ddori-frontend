import { act, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { RouteErrorPage } from '@/app/RouteErrorPage'
import { routes } from '@/app/routes'
import { server } from '@/mocks/node'
import {
  adminToken,
  childToken,
  createMockToken,
  guardianToken,
} from '@/mocks/token'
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
      ['/signup', '회원가입'],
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

    it('/ 에서 회원가입, 로그인 화면으로 가는 링크를 보여 준다', () => {
      renderAt('/')
      expect(screen.getByRole('link', { name: '시작하기' })).toHaveAttribute(
        'href',
        '/signup',
      )
      expect(screen.getByRole('link', { name: '로그인' })).toHaveAttribute(
        'href',
        '/login',
      )
    })
  })

  describe('보호자로 로그인했을 때', () => {
    it.each([
      ['/guardian', '보호자 화면'],
      ['/guardian/history', '알림, 응답 기록'],
      ['/guardian/shelter', '대피소'],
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

  describe('탭바', () => {
    // TabBar 는 routes 의 TabLayout 에서만 그린다. 화면에서 또 넣으면 두 개가 되니 개수까지 본다.
    function expectOnlyTabBar(name: string, other: string) {
      expect(screen.getAllByRole('navigation', { name })).toHaveLength(1)
      expect(screen.queryByRole('navigation', { name: other })).toBeNull()
    }

    it.each([
      '/child',
      '/child/learn',
      '/child/learn/ask',
      '/child/learn/sections/EARTHQUAKE',
      '/child/shelter',
      '/child/unknown',
    ])('아이의 %s 에는 아이 탭바가 하나만 있다', (path) => {
      setAccessToken(childToken())
      renderAt(path)
      expectOnlyTabBar('아이 메뉴', '보호자 메뉴')
    })

    it.each([
      '/guardian',
      '/guardian/history',
      '/guardian/shelter',
      '/guardian/settings',
      '/guardian/unknown',
    ])('보호자의 %s 에는 보호자 탭바가 하나만 있다', (path) => {
      setAccessToken(guardianToken())
      renderAt(path)
      expectOnlyTabBar('보호자 메뉴', '아이 메뉴')
    })

    it('레슨 풀이 화면은 문제에만 집중하도록 탭바가 없다', async () => {
      setAccessToken(childToken())
      // 기본 목데이터의 미응답 지진 알림이 있으면 학습이 잠겨(K-07) 레슨이 열리지 않아 알림을 비운다.
      server.use(
        http.get('/api/children/me/alerts', () => HttpResponse.json([])),
      )
      renderAt('/child/learn/lessons/1')
      expect(
        await screen.findByRole('heading', {
          level: 1,
          // 재난 이름(지진)은 섹션 목록을 받은 뒤 앞에 붙는다
          name: /1번째 레슨 집에서 흔들릴 때/,
        }),
      ).toBeInTheDocument()
      expect(screen.queryByRole('navigation', { name: '아이 메뉴' })).toBeNull()
    })

    it.each(['/', '/login', '/signup'])(
      '로그인 전 %s 에는 탭바가 없다',
      (path) => {
        renderAt(path)
        expect(screen.queryByRole('navigation', { name: /메뉴/ })).toBeNull()
      },
    )
  })

  it.each([
    [
      '만료된 토큰',
      createMockToken({ sub: '1', role: 'GUARDIAN' }, { expiresInSeconds: -1 }),
    ],
    ['모르는 역할', createMockToken({ sub: '1', role: 'UNKNOWN' })],
    ['손상된 토큰', 'not-a-jwt'],
  ])('%s 은 로그인하지 않은 것으로 본다', (_, token) => {
    setAccessToken(token)
    renderAt('/guardian')
    expectHeading('보호자 로그인')
  })

  describe('관리자 경로 (/admin)', () => {
    it.each([
      '/admin',
      '/admin/mock-alerts',
      '/admin/sections/1/new-lesson',
      '/admin/unknown',
    ])(
      '관리자 토큰이 없으면 %s 는 관리자 로그인 화면으로 보낸다',
      async (path) => {
        const { router } = renderAt(path)
        expect(
          await screen.findByRole('heading', {
            level: 1,
            name: '관리자 로그인',
          }),
        ).toBeInTheDocument()
        expect(currentPath(router)).toBe('/admin/login')
      },
    )

    it('보호자나 아이 토큰으로는 /admin 에 들어갈 수 없고 /admin/login 으로 보낸다', async () => {
      setAccessToken(guardianToken())
      const { router } = renderAt('/admin')
      expect(
        await screen.findByRole('heading', { level: 1, name: '관리자 로그인' }),
      ).toBeInTheDocument()
      expect(currentPath(router)).toBe('/admin/login')
    })

    it('관리자로 로그인하면 /admin 에서 섹션 목록을 PC 웹으로 보여 주고 폰 프레임은 쓰지 않는다', async () => {
      setAccessToken(adminToken())
      const { container } = renderAt('/admin')
      expect(
        await screen.findByRole('heading', {
          level: 1,
          name: '훈련 섹션과 레슨 목록',
        }),
      ).toBeInTheDocument()
      expect(container.querySelector('[data-app-frame]')).toBeNull()
    })

    it('관리자가 /child 나 /guardian 에 들어가면 /admin 으로 보낸다', async () => {
      setAccessToken(adminToken())
      const { router } = renderAt('/child')
      expect(
        await screen.findByRole('heading', {
          level: 1,
          name: '훈련 섹션과 레슨 목록',
        }),
      ).toBeInTheDocument()
      expect(currentPath(router)).toBe('/admin')
    })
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

  it('/없는-경로 는 404 화면을 보여 준다', () => {
    renderAt('/없는-경로')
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
