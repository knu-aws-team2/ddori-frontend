import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { routes } from '@/app/routes'
import { markAlertRedirected } from '@/entities/alert/redirected'
import { setPushEnvironment } from '@/features/push/environment'
import { server } from '@/mocks/node'
import { createFakePushEnvironment } from '@/mocks/push-environment'
import { childToken } from '@/mocks/token'
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

// /child 아래는 아이만 들어올 수 있어서 테스트마다 아이 토큰을 넣는다.
// 기본 목데이터의 아이는 김아이(LV.1 새싹 대원, 대구광역시 북구)다.
// 이 파일은 알림이 아니라 화면을 확인한다. 기본 목데이터의 응답 전 지진 알림(5번)이 홈으로 보내지 않도록 이미 보낸 기록을 남긴다.
beforeEach(() => {
  setAccessToken(childToken())
  markAlertRedirected(5)
})
afterEach(() => clearAccessToken())

const ME = '/api/children/me'
const ALERTS = '/api/children/me/alerts'
const LEVEL = 'LV.1 새싹 대원'
const FIRST_SCREEN = { timeout: 5000 }

/**
 * 헤더 이름 아래 글줄 수. 재난 중(locked)이면 이름만(1), 확인하는 동안(loading)은 글자 없는 배지 자리까지(2) 있다.
 * 두 상태 모두 레벨 글자는 없어서, 판정이 끝났는지는 이것으로만 가린다.
 */
function headerLines() {
  return document.querySelectorAll('header p').length
}

/** 알림이 없는 평상시로 둔다. 기본 목데이터는 응답 전 지진 알림(5번)이 있어 재난 중이다. */
function calm() {
  server.use(http.get(ALERTS, () => HttpResponse.json([])))
}

function renderSettings() {
  return renderWithProviders(routes, { initialEntries: ['/child/settings'] })
}

describe('아이 설정 (#90)', () => {
  it('평상시에는 내 정보와 배지 현황, 로그아웃을 보여 준다', async () => {
    calm()
    renderSettings()

    expect(
      screen.getByRole('heading', { level: 1, name: '설정' }),
    ).toBeInTheDocument()
    const me = screen.getByRole('region', { name: '내 정보' })
    expect(
      await within(me).findByText('김아이', {}, FIRST_SCREEN),
    ).toBeVisible()
    expect(within(me).getByText(LEVEL)).toBeInTheDocument()
    expect(within(me).getByText('대구광역시 북구')).toBeInTheDocument()
    // 헤더 배지와 내 정보 레벨 행 두 곳에 레벨이 보인다.
    expect(await screen.findAllByText(LEVEL)).toHaveLength(2)

    const badges = await screen.findByRole(
      'region',
      { name: '내 배지' },
      FIRST_SCREEN,
    )
    expect(
      await within(badges).findAllByRole('listitem', {}, FIRST_SCREEN),
    ).toHaveLength(5)

    expect(screen.getByRole('button', { name: '로그아웃' })).toBeInTheDocument()
    // 아이 탭바는 그대로 있다.
    expect(screen.getByRole('link', { name: '홈' })).toBeInTheDocument()
  })

  it.each(['/child', '/child/learn', '/child/shelter'])(
    '%s 의 Header 오른쪽 설정 링크로 설정 화면에 간다',
    async (path) => {
      // 학습 탭이 잠겨 홈으로 이동하면 클릭할 헤더가 도중에 교체된다.
      calm()
      const user = userEvent.setup()
      const { router } = renderWithProviders(routes, {
        initialEntries: [path],
      })
      await user.click(
        await screen.findByRole('link', { name: '설정' }, FIRST_SCREEN),
      )
      expect(
        await screen.findByRole('heading', { level: 1, name: '설정' }),
      ).toBeInTheDocument()
      expect(router.state.location.pathname).toBe('/child/settings')
      expect(screen.getByRole('link', { name: '설정' })).toHaveAttribute(
        'aria-current',
        'page',
      )
    },
  )

  it('재난 알림 받기 카드는 내 정보 뒤, 내 배지 앞에 있다', async () => {
    calm()
    setPushEnvironment(createFakePushEnvironment())
    renderSettings()

    const push = await screen.findByRole(
      'region',
      { name: '재난 알림 받기' },
      FIRST_SCREEN,
    )
    const me = screen.getByRole('region', { name: '내 정보' })
    const badges = await screen.findByRole(
      'region',
      { name: '내 배지' },
      FIRST_SCREEN,
    )
    expect(
      me.compareDocumentPosition(push) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      push.compareDocumentPosition(badges) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      within(push).getByRole('button', { name: '알림 켜기' }),
    ).toBeVisible()
  })

  it('재난 알림 화면(K-02)에는 카드가 없지만 재난 중에도 설정에서는 알림을 켤 수 있다', async () => {
    // 기본 목데이터에는 응답하지 않은 지진 알림이 있어 /child 가 K-02 를 보여 준다.
    setPushEnvironment(createFakePushEnvironment())
    const user = userEvent.setup()
    renderWithProviders(routes, { initialEntries: ['/child'] })

    await screen.findByRole('button', { name: '괜찮아요!' }, FIRST_SCREEN)
    expect(
      screen.queryByRole('region', { name: '재난 알림 받기' }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: '설정' }))
    const push = await screen.findByRole(
      'region',
      { name: '재난 알림 받기' },
      FIRST_SCREEN,
    )
    expect(
      within(push).getByRole('button', { name: '알림 켜기' }),
    ).toBeVisible()
  })

  it('재난 중(응답 전 알림)에는 레벨과 내 배지 칸을 숨기고 내 정보와 알림 받기는 그대로 둔다 (#120)', async () => {
    // 학습 잠금과 같은 기준으로 재난 중인지 본다. 최근 알림 상세까지 받아야 판단이 끝난다.
    let detailAnswered = false
    const onResponse = ({ request }: { request: Request }) => {
      if (new URL(request.url).pathname === `${ALERTS}/5`) detailAnswered = true
    }
    server.events.on('response:mocked', onResponse)
    try {
      setPushEnvironment(createFakePushEnvironment())
      renderSettings()

      const me = screen.getByRole('region', { name: '내 정보' })
      expect(
        await within(me).findByText('김아이', {}, FIRST_SCREEN),
      ).toBeVisible()
      expect(within(me).getByText('대구광역시 북구')).toBeInTheDocument()
      await waitFor(() => expect(detailAnswered).toBe(true))
      // 확인 중(loading)이 아니라 재난 중(locked)으로 판정이 끝났다: 배지 자리도 없다.
      await waitFor(() => expect(headerLines()).toBe(1))
      expect(
        await screen.findByRole(
          'region',
          { name: '재난 알림 받기' },
          FIRST_SCREEN,
        ),
      ).toBeInTheDocument()

      expect(screen.queryByText(LEVEL)).not.toBeInTheDocument()
      expect(within(me).queryByText('레벨')).not.toBeInTheDocument()
      expect(
        screen.queryByRole('region', { name: '내 배지' }),
      ).not.toBeInTheDocument()
    } finally {
      server.events.removeListener('response:mocked', onResponse)
    }
  })

  it('재난 중인지 확인하는 동안에는 레벨과 내 배지 칸을 보이지 않는다', async () => {
    server.use(http.get(ALERTS, () => new Promise<never>(() => {})))
    renderSettings()

    const me = screen.getByRole('region', { name: '내 정보' })
    expect(
      await within(me).findByText('김아이', {}, FIRST_SCREEN),
    ).toBeVisible()

    expect(screen.queryByText(LEVEL)).not.toBeInTheDocument()
    expect(
      screen.queryByRole('region', { name: '내 배지' }),
    ).not.toBeInTheDocument()
    // 헤더 높이가 흔들리지 않게 배지 자리는 글자 없는 배지가 아니라 회색 막대로 남긴다.
    expect(headerLines()).toBe(1)
    expect(
      document.querySelector('header [data-placeholder="badge"]'),
    ).toBeInTheDocument()
  })

  it('알림 목록을 못 불러오면 학습 탭처럼 재난 중으로 보지 않고 배지를 보여 준다', async () => {
    server.use(http.get(ALERTS, () => HttpResponse.error()))
    renderSettings()

    expect(
      await screen.findByRole('region', { name: '내 배지' }, FIRST_SCREEN),
    ).toBeInTheDocument()
  })

  it('알림을 이미 받고 있으면 설정에서도 카드가 남아 그렇다고 알려 준다', async () => {
    setPushEnvironment(
      createFakePushEnvironment({ permission: 'granted', subscribed: true }),
    )
    renderSettings()

    const push = await screen.findByRole(
      'region',
      { name: '재난 알림 받기' },
      FIRST_SCREEN,
    )
    expect(push).toHaveTextContent('알림을 받고 있어요.')
    expect(push.querySelector('[data-icon]')).toHaveAttribute(
      'data-icon',
      'check',
    )
  })

  it('알림이 오지 않는 휴대폰이면 설정에서도 경고를 보여 주고 버튼은 없다', async () => {
    renderSettings()

    const push = await screen.findByRole(
      'region',
      { name: '재난 알림 받기' },
      FIRST_SCREEN,
    )
    expect(push).toHaveTextContent(
      '이 휴대폰에서는 알림이 오지 않아요. 어른에게 보여 줘요.',
    )
    expect(within(push).queryByRole('button')).not.toBeInTheDocument()
  })

  it('동네가 없으면 "아직 없어요"로 보여 준다', async () => {
    server.use(
      http.get(ME, () =>
        HttpResponse.json({
          id: 10,
          name: '김아이',
          regionName: null,
          totalPoints: 0,
          level: 1,
          levelTitle: '새싹 대원',
        }),
      ),
    )
    renderSettings()

    const me = screen.getByRole('region', { name: '내 정보' })
    expect(
      await within(me).findByText('아직 없어요', {}, FIRST_SCREEN),
    ).toBeInTheDocument()
  })

  it('로그아웃을 누르면 한 번 더 묻고, 취소하면 그대로 있다', async () => {
    const user = userEvent.setup()
    renderSettings()

    await user.click(screen.getByRole('button', { name: '로그아웃' }))

    const question = screen.getByText('정말 나갈까요?')
    expect(question).toHaveFocus()
    expect(
      screen.getByText('다시 들어오려면 보호자에게 새 코드를 받아야 해요.'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '취소' }))

    expect(screen.queryByText('정말 나갈까요?')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '로그아웃' })).toHaveFocus()
    expect(getAccessToken()).not.toBeNull()
  })

  it('나가기를 누르면 로그아웃하고 시작 화면으로 간다', async () => {
    const user = userEvent.setup()
    renderSettings()

    await user.click(screen.getByRole('button', { name: '로그아웃' }))
    await user.click(screen.getByRole('button', { name: '나가기' }))

    expect(getAccessToken()).toBeNull()
    expect(
      await screen.findByRole('link', { name: '시작하기' }),
    ).toBeInTheDocument()
  })

  it('내 정보를 불러오는 동안 안내를 보여 준다', () => {
    server.use(http.get(ME, () => new Promise<never>(() => {})))
    renderSettings()

    const me = screen.getByRole('region', { name: '내 정보' })
    expect(within(me).getByRole('status')).toHaveTextContent(
      '내 정보를 불러오고 있어요.',
    )
  })

  it('내 정보를 못 불러오면 다시 불러올 수 있다', async () => {
    const user = userEvent.setup()
    // 나중에 넣은 핸들러가 먼저 응답한다. 처음 한 번만 실패하고, 다시 부르면 기본 목데이터가 응답한다.
    server.use(
      http.get(
        ME,
        () => HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 }),
        { once: true },
      ),
    )
    renderSettings()

    const me = screen.getByRole('region', { name: '내 정보' })
    const alert = await within(me).findByRole('alert', {}, FIRST_SCREEN)
    expect(alert).toHaveTextContent('내 정보를 못 불러왔어요.')

    await user.click(
      within(alert).getByRole('button', { name: '내 정보 다시 불러오기' }),
    )
    expect(await within(me).findByText('김아이')).toBeVisible()
  })

  it('인터넷이 끊기면 오프라인 안내를 보여 준다', async () => {
    server.use(http.get(ME, () => HttpResponse.error()))
    renderSettings()

    const me = screen.getByRole('region', { name: '내 정보' })
    expect(
      await within(me).findByRole('alert', {}, FIRST_SCREEN),
    ).toHaveTextContent('인터넷이 안 돼서 내 정보를 못 불러왔어요.')
  })
})
