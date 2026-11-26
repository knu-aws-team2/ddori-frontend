import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { routes } from '@/app/routes'
import { adminKeys } from '@/entities/admin/api'
import { MOCK_ADMIN } from '@/mocks/admin'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { adminToken } from '@/mocks/token'
import { getAccessToken, setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

function renderAdminHome() {
  setAccessToken(adminToken())
  return renderWithProviders(routes, { initialEntries: ['/admin'] })
}

describe('AdminSectionsPage (/admin)', () => {
  it('섹션별 레슨(단계, 제목, 주제)과 요약, 관리자 아이디를 보여 준다', async () => {
    renderAdminHome()

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: '훈련 섹션과 레슨 목록',
      }),
    ).toBeInTheDocument()

    expect(await screen.findByText(MOCK_ADMIN.loginId)).toBeInTheDocument()
    expect(screen.getByText('전체 섹션 4개')).toBeInTheDocument()
    expect(screen.getByText('등록 레슨 6개')).toBeInTheDocument()

    const quakeSection = screen.getByRole('region', {
      name: '흔들흔들! 지진에서 살아남기',
    })
    expect(within(quakeSection).getByText('등록 레슨 3개')).toBeInTheDocument()
    expect(
      within(quakeSection).getByText('집에서 흔들릴 때'),
    ).toBeInTheDocument()
    expect(
      within(quakeSection).getByText('주제: 지진 발생 시 실내 기본 행동요령'),
    ).toBeInTheDocument()
    expect(
      within(quakeSection).getByRole('link', { name: /레슨 만들기/ }),
    ).toHaveAttribute('href', '/admin/sections/1/new-lesson')
  })

  it('섹션의 레슨 만들기 버튼을 누르면 해당 섹션의 새 레슨 경로로 이동한다', async () => {
    const user = userEvent.setup()
    const { router } = renderAdminHome()

    const fireSection = await screen.findByRole('region', {
      name: '불이 났을 때 대피하기',
    })
    await user.click(
      within(fireSection).getByRole('link', { name: /레슨 만들기/ }),
    )

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: '레슨 만들기: 불이 났을 때 대피하기',
      }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin/sections/3/new-lesson')
  })

  it('로그아웃을 누르면 토큰을 지우고 관리자 로그인 화면으로 보낸다', async () => {
    const user = userEvent.setup()
    const { router } = renderAdminHome()

    await screen.findByRole('heading', {
      level: 1,
      name: '훈련 섹션과 레슨 목록',
    })
    await user.click(screen.getByRole('button', { name: '로그아웃' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: '관리자 로그인' }),
    ).toBeInTheDocument()
    expect(getAccessToken()).toBeNull()
    expect(router.state.location.pathname).toBe('/admin/login')
  })

  it('빈 목록이면 빈 상태 안내를 보여 준다', async () => {
    server.use(...scenarios.empty)
    renderAdminHome()

    expect(
      await screen.findByText('등록된 훈련 섹션이 없어요'),
    ).toBeInTheDocument()
  })

  it('서버 오류가 나면 안내와 다시 불러오기 버튼을 보여 주고 재시도할 수 있다', async () => {
    server.use(...scenarios.error)
    const user = userEvent.setup()
    renderAdminHome()

    expect(
      await screen.findByText('섹션 목록을 불러오지 못했어요'),
    ).toBeInTheDocument()

    server.resetHandlers()
    await user.click(screen.getByRole('button', { name: '다시 불러오기' }))

    expect(
      await screen.findByRole('region', {
        name: '흔들흔들! 지진에서 살아남기',
      }),
    ).toBeInTheDocument()
  })

  it.each([
    ['error', '섹션 목록을 불러오지 못했어요'],
    ['offline', '인터넷 연결을 확인해 주세요'],
  ] as const)(
    '%s로 재조회가 실패하면 기존 레슨을 유지하고 다시 불러올 수 있다',
    async (scenario, message) => {
      const user = userEvent.setup()
      const { queryClient } = renderAdminHome()
      const region = { name: '흔들흔들! 지진에서 살아남기' }
      await screen.findByRole('region', region)

      server.use(...scenarios[scenario])
      await act(async () => {
        await queryClient.refetchQueries({ queryKey: adminKeys.sections() })
      })

      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent(message)
      expect(alert).toHaveTextContent(
        '마지막으로 불러온 목록을 표시하고 있어요.',
      )
      expect(screen.getByRole('region', region)).toBeInTheDocument()
      expect(screen.getByText('등록 레슨 6개')).toBeInTheDocument()

      server.use(...scenarios.empty)
      await user.click(
        within(alert).getByRole('button', { name: '다시 불러오기' }),
      )

      expect(
        await screen.findByText('등록된 훈련 섹션이 없어요'),
      ).toBeInTheDocument()
      expect(screen.queryByRole('alert')).toBeNull()
      expect(screen.queryByRole('region', region)).toBeNull()
    },
  )

  it('재조회에서 403을 받으면 이전 섹션 목록과 요약을 숨긴다', async () => {
    const { queryClient } = renderAdminHome()
    const region = { name: '흔들흔들! 지진에서 살아남기' }
    await screen.findByRole('region', region)
    server.use(
      http.get('/api/admin/training/sections', () =>
        HttpResponse.json({ status: 403, code: 'FORBIDDEN' }, { status: 403 }),
      ),
    )

    await act(async () => {
      await queryClient.refetchQueries({ queryKey: adminKeys.sections() })
    })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '섹션 목록을 불러오지 못했어요',
    )
    expect(screen.queryByRole('region', region)).toBeNull()
    expect(screen.queryByText('전체 섹션 4개')).toBeNull()
  })

  it('오프라인이면 네트워크 오류 안내를 보여 준다', async () => {
    server.use(...scenarios.offline)
    renderAdminHome()

    expect(
      await screen.findByText('인터넷 연결을 확인해 주세요'),
    ).toBeInTheDocument()
  })
})
