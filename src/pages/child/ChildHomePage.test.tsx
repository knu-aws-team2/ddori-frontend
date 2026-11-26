import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { routes } from '@/app/routes'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { childToken } from '@/mocks/token'
import { clearAccessToken, setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

// /child 아래는 아이만 들어올 수 있어서(RequireRole) 테스트마다 아이 토큰을 넣는다.
// 기본 목데이터의 가장 최근 알림은 5번 지진 알림이다(행동 카드 6장, 단어 풀이 2개).
beforeEach(() => setAccessToken(childToken()))
afterEach(() => {
  clearAccessToken()
  Reflect.deleteProperty(navigator, 'geolocation')
})

const REPLY = '/api/children/me/alerts/:alertId/reply'
// 제목은 줄바꿈(\n)으로 두 줄이라 사이 공백을 넉넉히 본다.
const SAFE_TITLE = /잘했어요!\s*보호자에게 전달됐어요/
const LAST_CARD = '안내 방송을 잘 듣고 따라 해요.'

// 첫 화면은 목록, 상세, 내 정보를 불러온 뒤에 뜬다. 전체 테스트를 함께 돌리면 느려서 넉넉히 기다린다.
const FIRST_SCREEN = { timeout: 5000 }

function renderHome() {
  return renderWithProviders(routes, { initialEntries: ['/child'] })
}

/** 위치를 바로 찾아 주는 브라우저. */
function allowLocation() {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: (success: PositionCallback) =>
        success({
          coords: { latitude: 35.88, longitude: 128.6, accuracy: 20 },
          timestamp: Date.now(),
        } as GeolocationPosition),
      watchPosition: () => 0,
      clearWatch: () => {},
    },
  })
}

describe('아이 메인의 재난 알림 흐름', () => {
  it('응답하지 않은 알림이면 K-02 를 보여 준다', async () => {
    renderHome()

    expect(
      await screen.findByRole('button', { name: '괜찮아요!' }, FIRST_SCREEN),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '도와줘요!' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('img', { name: '지진' })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 2, name: '원래 문자' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/대구 북구 북쪽 4km 지역/)).toBeInTheDocument()

    const follow = within(screen.getByRole('region', { name: '따라 해요' }))
    expect(follow.getAllByRole('button')).toHaveLength(6)
    expect(
      screen.queryByRole('link', { name: '119 전화하기' }),
    ).not.toBeInTheDocument()
  })

  it('쉬운 말로 바뀌면 단어 풀이와 강조한 낱말을 보여 준다', async () => {
    renderHome()

    expect(
      await screen.findByText(
        '규모: 지진이 얼마나 센지 나타내는 숫자예요.',
        {},
        { timeout: 8000 },
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText('낙하물: 위에서 떨어지는 물건이에요.'),
    ).toBeInTheDocument()
    expect(screen.getByText('규모', { selector: 'strong' })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: '대구 북구에서 땅이 흔들렸어요. 책상 밑에 들어가 머리를 지켜요.',
      }),
    ).toBeInTheDocument()
  }, 15_000)

  it('행동 카드를 누르면 완료로 바뀐다', async () => {
    const user = userEvent.setup()
    renderHome()

    const first = await screen.findByRole(
      'button',
      { name: /책상 밑으로 들어가/ },
      FIRST_SCREEN,
    )
    expect(first).toHaveAttribute('aria-pressed', 'false')
    await user.click(first)
    expect(first).toHaveAttribute('aria-pressed', 'true')
  })

  it('괜찮아요를 누르면 K-04 를 보여 준다', async () => {
    const user = userEvent.setup()
    renderHome()

    await user.click(
      await screen.findByRole('button', { name: '괜찮아요!' }, FIRST_SCREEN),
    )

    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: SAFE_TITLE,
      }),
    ).toBeInTheDocument()
    // 또또 말풍선은 행동 카드의 마지막 문장이다.
    expect(screen.getByText(LAST_CARD)).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 2, name: '가까운 대피소' }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/배지를 받았어요/)).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '괜찮아요!' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { level: 2, name: '따라 해요' }),
    ).not.toBeInTheDocument()
  })

  it('도와줘요를 누르면 K-03 을 보여 주고, 이제 괜찮아요로 바꿀 수 있다', async () => {
    allowLocation()
    const user = userEvent.setup()
    renderHome()

    const first = await screen.findByRole(
      'button',
      { name: /책상 밑으로 들어가/ },
      FIRST_SCREEN,
    )
    await user.click(first)
    await user.click(screen.getByRole('button', { name: '도와줘요!' }))

    expect(
      await screen.findByText('보호자에게 알렸어요! 조금만 기다려요!'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '119 전화하기' })).toHaveAttribute(
      'href',
      'tel:119',
    )
    expect(
      screen.queryByRole('button', { name: '도와줘요!' }),
    ).not.toBeInTheDocument()
    // K-02 에서 한 행동 카드는 K-03 에서도 완료로 남는다.
    expect(
      screen.getByRole('button', { name: /책상 밑으로 들어가/ }),
    ).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('button', { name: '이제 괜찮아요' }))
    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: SAFE_TITLE,
      }),
    ).toBeInTheDocument()
  })

  it('위치를 못 찾으면 도와줘요는 저장하고 위치 다시 보내기를 준다', async () => {
    // jsdom 에는 navigator.geolocation 이 없다.
    const user = userEvent.setup()
    renderHome()

    await user.click(
      await screen.findByRole('button', { name: '도와줘요!' }, FIRST_SCREEN),
    )

    expect(
      await screen.findByText(
        '도와줘요 응답은 저장했어요. 내 위치는 못 보냈어요. 어디 있는지 어른에게 말해요.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '위치 다시 보내기' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: '119 전화하기' }),
    ).toBeInTheDocument()
  })

  it('응답을 못 보내면 K-02 에 남아 다시 보내기를 준다', async () => {
    server.use(
      http.put(REPLY, () =>
        HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 }),
      ),
    )
    const user = userEvent.setup()
    renderHome()

    await user.click(
      await screen.findByRole('button', { name: '괜찮아요!' }, FIRST_SCREEN),
    )

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('아직 못 보냈어요. 다시 보내 볼까요?')
    expect(
      within(alert).getByRole('button', { name: '다시 보내기' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '괜찮아요!' }),
    ).toBeInTheDocument()
  })

  it('알림이 없으면 알림 화면을 그리지 않는다', async () => {
    server.use(...scenarios.empty)
    renderHome()

    expect(
      await screen.findByText('준비 중', {}, FIRST_SCREEN),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '괜찮아요!' }),
    ).not.toBeInTheDocument()
  })

  it.each([
    ['error', '알림을 못 불러왔어요.'],
    ['offline', '인터넷이 안 돼서 알림을 못 불러왔어요.'],
  ] as const)(
    '%s 이면 안내와 다시 불러오기를 보여 준다',
    async (name, text) => {
      server.use(...scenarios[name])
      renderHome()

      const alert = await screen.findByRole('alert', {}, FIRST_SCREEN)
      expect(alert).toHaveTextContent(text)
      expect(
        within(alert).getByRole('button', { name: '다시 불러오기' }),
      ).toBeInTheDocument()
    },
  )
})
