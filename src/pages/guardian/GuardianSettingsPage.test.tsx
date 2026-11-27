import { onlineManager } from '@tanstack/react-query'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http } from 'msw'
import { describe, expect, it } from 'vitest'
import { routes } from '@/app/routes'
import { setPushEnvironment } from '@/features/push/environment'
import { problem } from '@/mocks/auth'
import { server } from '@/mocks/node'
import { createFakePushEnvironment } from '@/mocks/push-environment'
import { scenarios } from '@/mocks/scenarios'
import { guardianToken } from '@/mocks/token'
import { getAccessToken, setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

const CHILDREN_PATH = '/api/guardians/me/children'

function renderSettings(path = '/guardian/settings') {
  setAccessToken(guardianToken())
  const user = userEvent.setup()
  return { user, ...renderWithProviders(routes, { initialEntries: [path] }) }
}

const childrenList = () => screen.findByRole('list', { name: '연결된 아이' })

describe('GuardianSettingsPage', () => {
  it('연결된 아이의 이름과 지역, 내 계정을 보여 준다', async () => {
    renderSettings()
    expect(
      screen.getByRole('heading', { level: 1, name: '설정' }),
    ).toBeInTheDocument()
    const list = within(await childrenList())
    const items = list.getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(items[0]).toHaveAccessibleName('김아이')
    expect(within(items[0]!).getByText('대구광역시 북구')).toBeVisible()
    expect(items[1]).toHaveAccessibleName('김둘째')
    expect(
      within(items[1]!).getByText('지역을 아직 고르지 않았어요'),
    ).toBeVisible()

    const account = screen.getByRole('region', { name: '내 계정' })
    expect(
      await within(account).findByText('김보호, 아이디 guardian1'),
    ).toBeVisible()
    expect(
      screen.getByText(
        '만 14세 미만 아동은 보호자 가입 후 아이 계정을 연결해요.',
      ),
    ).toBeVisible()
  })

  it('새 연결 코드 받기를 누르면 6자리 코드와 남은 시간, 이전 코드 안내를 보여 준다', async () => {
    const { user } = renderSettings()
    const item = within(
      within(await childrenList()).getAllByRole('listitem')[0]!,
    )
    expect(item.getByRole('status')).toHaveTextContent(
      '새 코드를 받으면 전에 받은 코드는 바로 못 써요.',
    )
    await user.click(item.getByRole('button', { name: '새 연결 코드 받기' }))
    expect(await item.findByText('012345')).toBeVisible()
    expect(item.getByText(/^\d+분 \d{2}초 남았어요$/)).toBeVisible()
    expect(item.getByRole('status')).toHaveTextContent(
      '새 연결 코드를 받았어요. 이전 코드는 이제 쓸 수 없어요.',
    )
    // 코드는 URL 과 저장소에 남기지 않는다.
    expect(window.location.href).not.toContain('012345')
    expect(JSON.stringify({ ...localStorage })).not.toContain('012345')
  })

  it('아이가 없으면 아이 등록하기 링크를 보여 준다 (scenario=empty)', async () => {
    server.use(...scenarios.empty)
    renderSettings()
    expect(await screen.findByText('아직 연결된 아이가 없어요.')).toBeVisible()
    expect(screen.getByRole('link', { name: '아이 등록하기' })).toHaveAttribute(
      'href',
      '/signup/done',
    )
  })

  it('오프라인에서 처음 열면 아이 목록 안내와 재시도 버튼을 보여 준다', async () => {
    onlineManager.setOnline(false)
    try {
      renderSettings()
      expect(
        await screen.findByText(
          '인터넷에 연결되어 있지 않아 아이 목록을 불러오지 못했어요.',
        ),
      ).toBeVisible()
      expect(
        screen.getByRole('button', { name: '아이 목록 다시 불러오기' }),
      ).toBeVisible()
    } finally {
      onlineManager.setOnline(true)
    }
  })

  it('아이 목록을 불러오지 못하면 다시 불러오기를 보여 준다', async () => {
    server.use(
      http.get(CHILDREN_PATH, () =>
        problem(500, 'INTERNAL_ERROR', '잠시 후 다시 시도해 주세요.'),
      ),
    )
    const { user } = renderSettings()
    expect(
      await screen.findByText('아이 목록을 불러오지 못했어요.'),
    ).toBeVisible()
    server.resetHandlers()
    await user.click(
      screen.getByRole('button', { name: '아이 목록 다시 불러오기' }),
    )
    expect(await childrenList()).toBeVisible()
  })

  it('연결된 아이마다 배지 현황을 보여 준다', async () => {
    renderSettings()
    const card = await screen.findByRole('region', { name: '배지 현황' })
    const items = within(
      within(card).getByRole('list', { name: '배지 현황' }),
    ).getAllByRole('listitem', { name: /김/ })
    expect(items).toHaveLength(2)

    // 김아이는 학습 목데이터에서 첫 레슨을 마쳐 준비 새싹을 받았다.
    const first = within(items[0]!)
    expect(items[0]).toHaveAccessibleName('김아이')
    expect(await first.findByText('배지 5개 중 1개를 받았어요')).toBeVisible()
    const firstBadges = within(
      first.getByRole('list', { name: '김아이' }),
    ).getAllByRole('listitem')
    expect(firstBadges).toHaveLength(5)
    expect(firstBadges[0]).toHaveTextContent('준비 새싹받음')
    expect(firstBadges[1]).toHaveTextContent('튼튼 거북이아직')

    expect(items[1]).toHaveAccessibleName('김둘째')
    expect(
      await within(items[1]!).findByText('배지 5개 중 0개를 받았어요'),
    ).toBeVisible()
  })

  it('배지를 불러오지 못한 아이는 다시 불러오기를 보여 준다', async () => {
    server.use(
      http.get(`${CHILDREN_PATH}/:childId/badges`, () =>
        problem(500, 'INTERNAL_ERROR', '잠시 후 다시 시도해 주세요.'),
      ),
    )
    const { user } = renderSettings()
    const card = await screen.findByRole('region', { name: '배지 현황' })
    await waitFor(() =>
      expect(
        within(card).getAllByText('배지를 불러오지 못했어요.'),
      ).toHaveLength(2),
    )
    server.resetHandlers()
    await user.click(
      within(card).getByRole('button', { name: '김아이 배지 다시 불러오기' }),
    )
    expect(
      await within(card).findByText('배지 5개 중 1개를 받았어요'),
    ).toBeVisible()
  })

  it('아이가 없으면 배지 현황을 두지 않는다 (scenario=empty)', async () => {
    server.use(...scenarios.empty)
    renderSettings()
    expect(await screen.findByText('아직 연결된 아이가 없어요.')).toBeVisible()
    expect(
      screen.queryByRole('region', { name: '배지 현황' }),
    ).not.toBeInTheDocument()
  })

  it('로그아웃하면 토큰을 지우고 시작 화면(/)으로 간다', async () => {
    const { user, router } = renderSettings()
    await childrenList()
    await user.click(screen.getByRole('button', { name: '로그아웃' }))
    expect(getAccessToken()).toBeNull()
    expect(
      await screen.findByRole('heading', { level: 1, name: '또리' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
  })

  // /guardian/shelter 는 아직 Header 가 없는 자리표시 화면이라 뺀다.
  it.each(['/guardian', '/guardian/history'])(
    '%s 의 Header 오른쪽 설정 링크로 설정 화면에 간다',
    async (path) => {
      const { user, router } = renderSettings(path)
      await user.click(await screen.findByRole('link', { name: '설정' }))
      expect(
        await screen.findByRole('heading', { level: 1, name: '설정' }),
      ).toBeInTheDocument()
      expect(router.state.location.pathname).toBe('/guardian/settings')
      // 설정 화면에서는 설정 링크가 지금 화면으로 표시된다.
      expect(screen.getByRole('link', { name: '설정' })).toHaveAttribute(
        'aria-current',
        'page',
      )
    },
  )

  it('보호자 홈의 설정 링크로 설정 화면에 간다', async () => {
    const { user, router } = renderSettings('/guardian')
    await user.click(await screen.findByRole('link', { name: '설정' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: '설정' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/guardian/settings')
  })

  it('카드는 연결된 아이, 재난 알림 받기, 배지 현황, 내 계정 순서로 놓인다', async () => {
    setPushEnvironment(createFakePushEnvironment())
    renderSettings()
    await childrenList()
    await screen.findByRole('region', { name: '배지 현황' })
    const names = screen
      .getAllByRole('region')
      .map((region) => region.getAttribute('aria-labelledby'))
      .map((id) => document.getElementById(id ?? '')?.textContent)
    expect(names).toEqual([
      '연결된 아이',
      '재난 알림 받기',
      '배지 현황',
      '내 계정',
    ])
  })

  it('이미 켰으면 재난 알림 받기 카드가 알림을 받고 있어요 를 보여 준다', async () => {
    setPushEnvironment(createFakePushEnvironment({ permission: 'granted' }))
    renderSettings()
    expect(
      screen.getByRole('region', { name: '재난 알림 받기' }),
    ).toHaveTextContent('알림을 받고 있어요.')
    await childrenList()
  })

  it('아직 안 켰으면 알림 켜기 버튼을 보여 준다', async () => {
    setPushEnvironment(createFakePushEnvironment())
    renderSettings()
    expect(
      within(screen.getByRole('region', { name: '재난 알림 받기' })).getByRole(
        'button',
        { name: '알림 켜기' },
      ),
    ).toBeVisible()
    await childrenList()
  })
})
