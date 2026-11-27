import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { routes } from '@/app/routes'
import {
  formatDistanceWalk,
  sortSheltersByDistance,
} from '@/features/shelters/distance'
import { setVoiceEnvironment } from '@/features/child-alerts/voice-environment'
import { setPushEnvironment } from '@/features/push/environment'
import { server } from '@/mocks/node'
import { createFakePushEnvironment } from '@/mocks/push-environment'
import { createFakeVoiceEnvironment } from '@/mocks/voice-environment'
import { scenarios } from '@/mocks/scenarios'
import { mockDaeguBukguShelters } from '@/mocks/shelters'
import { childToken } from '@/mocks/token'
import { clearAccessToken, setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

// /child 아래는 아이만 들어올 수 있어서(RequireRole) 테스트마다 아이 토큰을 넣는다.
// 기본 목데이터의 가장 최근 알림은 5번 지진 알림이다(행동 카드 4장, 단어 풀이 2개).
beforeEach(() => setAccessToken(childToken()))
afterEach(() => {
  clearAccessToken()
  Reflect.deleteProperty(navigator, 'geolocation')
})

const REPLY = '/api/children/me/alerts/:alertId/reply'
// 제목은 줄바꿈(\n)으로 두 줄이라 사이 공백을 넉넉히 본다.
const SAFE_TITLE = /잘했어요!\s*보호자에게 전달됐어요/
const LAST_CARD = '운동장처럼 넓은 곳으로 가요'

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

    // 행동 카드는 한 번에 한 단계씩 나온다(#157)
    const follow = within(screen.getByRole('region', { name: '따라 해요' }))
    expect(follow.getAllByRole('button')).toHaveLength(1)
    expect(follow.getByRole('status')).toHaveTextContent(
      '했으면 카드를 눌러요. 뒤에 3개 더 있어요.',
    )
    expect(
      screen.queryByRole('link', { name: '119 전화하기' }),
    ).not.toBeInTheDocument()
  })

  it('응답 버튼이 원래 문자 카드보다 앞에 온다', async () => {
    renderHome()

    const ok = await screen.findByRole(
      'button',
      { name: '괜찮아요!' },
      FIRST_SCREEN,
    )
    const help = screen.getByRole('button', { name: '도와줘요!' })
    const original = screen.getByRole('heading', {
      level: 2,
      name: '원래 문자',
    })
    // 원래 문자 카드가 앞에 있으면 낮은 화면에서 응답 버튼이 탭바에 가린다(#154).
    for (const button of [ok, help]) {
      expect(
        button.compareDocumentPosition(original) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    }
  })

  it('재난 알림 화면 헤더에는 이름만 있고 등급 배지는 없다', async () => {
    renderHome()

    await screen.findByRole('button', { name: '괜찮아요!' }, FIRST_SCREEN)
    const header = within(document.querySelector('header') as HTMLElement)
    expect(await header.findByText('김아이')).toBeInTheDocument()
    expect(header.queryByText(/LV\./)).not.toBeInTheDocument()
  })

  it('재난 알림을 불러오는 동안에도 등급 배지 글자를 보여 주지 않는다', async () => {
    // 알림 목록 응답을 늦춰 불러오는 중(loading)에 머물게 한 뒤 기본 응답으로 넘긴다.
    server.use(
      http.get('/api/children/me/alerts', async () => {
        await delay(300)
      }),
    )
    renderHome()

    const header = within(document.querySelector('header') as HTMLElement)
    expect(await header.findByText('김아이')).toBeInTheDocument()
    expect(header.queryByText(/LV\./)).not.toBeInTheDocument()
    await screen.findByRole('button', { name: '괜찮아요!' }, FIRST_SCREEN)
    expect(header.queryByText(/LV\./)).not.toBeInTheDocument()
  })

  it('쉬운 말로 바뀌면 강조한 낱말을 보여 주고, 단어 풀이는 "어려운 말 뜻"을 눌러 펼친다', async () => {
    const user = userEvent.setup()
    renderHome()

    const toggle = await screen.findByRole(
      'button',
      { name: '어려운 말 뜻' },
      { timeout: 8000 },
    )
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(
      screen.queryByText('규모: 지진이 얼마나 센지 나타내는 숫자예요.'),
    ).not.toBeVisible()

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(
      screen.getByText('규모: 지진이 얼마나 센지 나타내는 숫자예요.'),
    ).toBeVisible()
    expect(
      screen.getByText('낙하물: 위에서 떨어지는 물건이에요.'),
    ).toBeVisible()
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
    // 다음 카드가 바로 아래에 올라온다(#157)
    expect(
      screen.getByRole('button', { name: /흔들림이 멈추면 계단으로/ }),
    ).toHaveAttribute('aria-pressed', 'false')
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
    // 임시 문구 대신 Card/대피소 3장이다.
    const shelters = within(
      screen.getByRole('region', { name: '가까운 대피소' }),
    )
    expect(await shelters.findAllByRole('listitem')).toHaveLength(3)
    expect(screen.queryByText(/곧 보여 줄게요/)).not.toBeInTheDocument()
    expect(screen.queryByText(/배지를 받았어요/)).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '괜찮아요!' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { level: 2, name: '따라 해요' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '다 봤어요' }),
    ).toBeInTheDocument()
  })

  it('K-04 에서 다 봤어요를 누르면 평상시 화면(K-01)으로 돌아간다', async () => {
    const user = userEvent.setup()
    renderHome()

    expect(
      await screen.findByRole('button', { name: '괜찮아요!' }, FIRST_SCREEN),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: '다 봤어요' }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '괜찮아요!' }))
    await screen.findByRole('heading', { level: 2, name: SAFE_TITLE })
    expect(screen.queryByText(/^LV\.\d+/)).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /다음 레벨까지/ }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '다 봤어요' }))
    expect(
      await screen.findByRole('heading', {
        name: '안녕! 나는 안전친구 또또야',
      }),
    ).toBeInTheDocument()
    expect(screen.getByRole('region', { name: '내 배지' })).toBeInTheDocument()
    expect(screen.getByText(/^LV\.\d+/)).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /다음 레벨까지/ }),
    ).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveFocus()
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
    expect(
      screen.getByRole('button', { name: /흔들림이 멈추면 계단으로/ }),
    ).toHaveAttribute('aria-pressed', 'false')

    await user.click(screen.getByRole('button', { name: '이제 괜찮아요' }))
    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: SAFE_TITLE,
      }),
    ).toBeInTheDocument()
  })

  it('도와줘요를 보낸 순간에만 119 버튼과 위치 카드가 차례로 올라오고, 다시 열면 움직이지 않는다', async () => {
    allowLocation()
    const user = userEvent.setup()
    const first = renderHome()
    await user.click(
      await screen.findByRole('button', { name: '도와줘요!' }, FIRST_SCREEN),
    )
    await screen.findByText('보호자에게 알렸어요! 조금만 기다려요!')
    const call = screen.getByRole('link', { name: '119 전화하기' })
    const card = screen
      .getByText('보호자에게 알렸어요! 조금만 기다려요!')
      .closest('section')
    expect(call).toHaveClass('animate-help-in', 'motion-reduce:animate-none')
    expect(call.style.animationDelay).toBe('')
    expect(card).toHaveClass('animate-help-in', 'motion-reduce:animate-none')
    expect(card?.style.animationDelay).toBe('60ms')
    first.unmount()

    // 저장된 도와줘요로 다시 열면 바로 K-03 이라 움직이지 않는다.
    renderHome()
    const reopened = await screen.findByRole(
      'link',
      { name: '119 전화하기' },
      FIRST_SCREEN,
    )
    expect(reopened).not.toHaveClass('animate-help-in')
    expect(
      screen
        .getByText('보호자에게 알렸어요! 조금만 기다려요!')
        .closest('section'),
    ).not.toHaveClass('animate-help-in')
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
      await screen.findByRole(
        'heading',
        { name: '안녕! 나는 안전친구 또또야' },
        FIRST_SCREEN,
      ),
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

const BADGES = '/api/children/me/badges'

/** 배지 응답 한 건. 그림이 있는 배지는 그림 안에 이름이 있어서 스크린 리더 글로만 읽는다. */
function badge(id: number, code: string, name: string, earned: boolean) {
  return {
    id,
    code,
    name,
    sectionId: null,
    sectionCode: null,
    requiredLessonCount: 3,
    currentLessonCount: earned ? 3 : 0,
    earned,
    earnedAt: earned ? '2026-11-25T09:00:00Z' : null,
  }
}

// backend 배지 5종 중 2개를 받은 아이
const TWO_OF_FIVE = [
  badge(1, 'FIRST_TRAINING', '준비 새싹', true),
  badge(2, 'EARTHQUAKE_MASTER', '튼튼 거북이', true),
  badge(3, 'WATER_MASTER', '우산 지킴이', false),
  badge(4, 'FIRE_MASTER', '불조심 소방관', false),
  badge(5, 'HEAT_MASTER', '더위 지킴이', false),
]

describe('아이 메인 평상시 (K-01)', () => {
  beforeEach(() => server.use(...scenarios.empty))

  async function findBadgeSection() {
    return screen.findByRole('region', { name: '내 배지' }, FIRST_SCREEN)
  }

  it('또또 히어로와 내 배지 칸을 보여 준다', async () => {
    server.use(http.get(BADGES, () => HttpResponse.json(TWO_OF_FIVE)))
    renderHome()

    expect(
      await screen.findByRole(
        'heading',
        { name: '안녕! 나는 안전친구 또또야' },
        FIRST_SCREEN,
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText('재난문자가 오면 쉬운 말로 알려 줄게!'),
    ).toBeInTheDocument()

    const section = await findBadgeSection()
    const list = await within(section).findByRole('list', { name: '내 배지' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(5)
    // 화면에는 "2 / 5", 스크린 리더는 문장으로 읽는다.
    expect(within(section).getByText('2 / 5')).toHaveAttribute(
      'aria-hidden',
      'true',
    )
    expect(
      within(section).getByText('5개 중에 2개 받았어요'),
    ).toBeInTheDocument()
    // 탭바는 그대로 있다.
    expect(screen.getByRole('link', { name: '학습' })).toBeInTheDocument()
    // 평상시 홈(K-01)은 등급 배지를 그대로 보여 준다.
    expect(await screen.findByText('LV.1 새싹 대원')).toBeInTheDocument()
  })

  it('배지마다 이름과 받았는지를 읽어 주고, 못 받은 배지는 흐리게 보여 준다', async () => {
    server.use(http.get(BADGES, () => HttpResponse.json(TWO_OF_FIVE)))
    renderHome()

    const list = await within(await findBadgeSection()).findByRole('list')
    const items = within(list).getAllByRole('listitem')

    expect(items.map((item) => item.textContent)).toEqual([
      '준비 새싹, 받음',
      '튼튼 거북이, 받음',
      '우산 지킴이, 아직 못 받음',
      '불조심 소방관, 아직 못 받음',
      '더위 지킴이, 아직 못 받음',
    ])
    expect(items[0].querySelector('img')).not.toHaveClass('opacity-50')
    expect(items[2].querySelector('img')).toHaveClass('opacity-50')
  })

  it('배지는 아직 누를 수 없다', async () => {
    server.use(http.get(BADGES, () => HttpResponse.json(TWO_OF_FIVE)))
    renderHome()

    const section = await findBadgeSection()
    await within(section).findByRole('list')
    expect(within(section).queryAllByRole('button')).toHaveLength(0)
    expect(within(section).queryAllByRole('link')).toHaveLength(0)
  })

  it('배지를 불러오는 동안 안내를 보여 준다', async () => {
    server.use(http.get(BADGES, () => new Promise<never>(() => {})))
    renderHome()

    const section = await findBadgeSection()
    expect(within(section).getByRole('status')).toHaveTextContent(
      '배지를 불러오고 있어요.',
    )
  })

  it('받을 배지가 없으면 빈 안내를 보여 준다', async () => {
    server.use(http.get(BADGES, () => HttpResponse.json([])))
    renderHome()

    const section = await findBadgeSection()
    expect(
      await within(section).findByText(
        '아직 배지가 없어요. 학습을 하면 받을 수 있어요.',
      ),
    ).toBeInTheDocument()
  })

  it('배지를 못 불러오면 히어로는 그대로 두고 다시 불러올 수 있다', async () => {
    // 나중에 넣은 핸들러가 먼저 응답한다. 처음 한 번만 실패하고, 다시 부르면 성공한다.
    server.use(http.get(BADGES, () => HttpResponse.json(TWO_OF_FIVE)))
    server.use(
      http.get(
        BADGES,
        () => HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 }),
        { once: true },
      ),
    )
    renderHome()

    const section = await findBadgeSection()
    const alert = await within(section).findByRole('alert', {}, FIRST_SCREEN)
    expect(alert).toHaveTextContent('배지를 못 불러왔어요.')
    expect(
      screen.getByRole('heading', { name: '안녕! 나는 안전친구 또또야' }),
    ).toBeInTheDocument()

    await userEvent.click(
      within(alert).getByRole('button', { name: '배지 다시 불러오기' }),
    )
    expect(
      await within(section).findByText('5개 중에 2개 받았어요'),
    ).toBeInTheDocument()
  })

  it('인터넷이 끊기면 오프라인 안내를 보여 준다', async () => {
    server.use(http.get(BADGES, () => HttpResponse.error()))
    renderHome()

    const section = await findBadgeSection()
    expect(
      await within(section).findByRole('alert', {}, FIRST_SCREEN),
    ).toHaveTextContent('인터넷이 안 돼서 배지를 못 불러왔어요.')
  })

  it('재난 알림 받기 카드가 내 배지 위에 있고, 이미 켰으면 숨긴다', async () => {
    setPushEnvironment(createFakePushEnvironment())
    renderHome()

    const push = await screen.findByRole(
      'region',
      { name: '재난 알림 받기' },
      FIRST_SCREEN,
    )
    const badges = await findBadgeSection()
    expect(
      push.compareDocumentPosition(badges) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      within(push).getByRole('button', { name: '알림 켜기' }),
    ).toBeVisible()
  })

  it('이미 알림을 켰으면 카드를 두지 않는다', async () => {
    setPushEnvironment(createFakePushEnvironment({ permission: 'granted' }))
    renderHome()

    await findBadgeSection()
    expect(
      screen.queryByRole('region', { name: '재난 알림 받기' }),
    ).not.toBeInTheDocument()
  })

  it('알림이 오면 K-01 대신 K-02 를 보여 준다', async () => {
    server.resetHandlers()
    setPushEnvironment(createFakePushEnvironment())
    renderHome()

    expect(
      await screen.findByRole('button', { name: '괜찮아요!' }, FIRST_SCREEN),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('region', { name: '내 배지' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('region', { name: '재난 알림 받기' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /다음 레벨까지/ }),
    ).not.toBeInTheDocument()
  })

  it('평상시 헤더 레벨 배지 버블을 누르면 다음 레벨까지 남은 포인트를 보여 준다', async () => {
    server.use(
      http.get('/api/children/me', () =>
        HttpResponse.json({
          id: 10,
          name: '김민우',
          regionName: '대구광역시 북구',
          totalPoints: 42,
          level: 2,
          levelTitle: '꼬마 대원',
        }),
      ),
    )
    const user = userEvent.setup()
    renderHome()

    const banner = await screen.findByRole('banner', {}, FIRST_SCREEN)
    const trigger = await within(banner).findByRole(
      'button',
      {
        name: 'LV.2 꼬마 대원, 다음 레벨까지 18포인트 남음 (12/30)',
      },
      FIRST_SCREEN,
    )
    await user.click(trigger)

    const popover = within(banner).getByRole('region', {
      name: '다음 레벨 안내',
    })
    expect(popover).toHaveTextContent('다음 레벨까지 18P 남았어요')
    expect(popover).toHaveTextContent('12/30P')
    expect(popover).toHaveTextContent('다음 칭호 LV.3 용감한 대원')
  })
})

const SHELTERS = '/api/children/me/shelters'
const CHILD_COORDS = { latitude: 35.88, longitude: 128.6 }

/** 위치 권한을 거부한 브라우저. */
function denyLocation() {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: (
        _success: PositionCallback,
        error: PositionErrorCallback,
      ) =>
        error({
          code: 1,
          message: 'denied',
          PERMISSION_DENIED: 1,
          POSITION_UNAVAILABLE: 2,
          TIMEOUT: 3,
        } as GeolocationPositionError),
      watchPosition: () => 0,
      clearWatch: () => {},
    },
  })
}

describe('K-04 가까운 대피소', () => {
  /** 괜찮아요를 눌러 K-04 로 간 뒤 "가까운 대피소" 칸을 돌려준다. */
  async function openShelters() {
    const user = userEvent.setup()
    renderHome()
    await user.click(
      await screen.findByRole('button', { name: '괜찮아요!' }, FIRST_SCREEN),
    )
    await screen.findByRole('heading', { level: 2, name: SAFE_TITLE })
    return {
      user,
      section: screen.getByRole('region', { name: '가까운 대피소' }),
    }
  }

  it('처음에는 서버가 준 순서로 3곳을 유형과 주소로 보여 주고, 카드는 누를 수 없다', async () => {
    const { section } = await openShelters()

    const list = await within(section).findByRole('list', {
      name: '가까운 대피소',
    })
    const items = within(list).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual(
      mockDaeguBukguShelters
        .slice(0, 3)
        .map((s) => `${s.name}${s.type}, ${s.address}`),
    )
    // 누를 수 있는 것은 위치 버튼 하나다.
    expect(within(section).getAllByRole('button')).toEqual([
      within(section).getByRole('button', { name: '내 위치로 찾기' }),
    ])
  })

  it('내 위치로 찾기를 누르면 가까운 3곳을 거리와 도보 시간으로 보여 준다', async () => {
    allowLocation()
    const { user, section } = await openShelters()

    await user.click(
      await within(section).findByRole('button', { name: '내 위치로 찾기' }),
    )

    expect(
      await within(section).findByRole('button', { name: '가까운 순' }),
    ).toBeInTheDocument()
    const expected = sortSheltersByDistance(
      mockDaeguBukguShelters,
      CHILD_COORDS,
    ).slice(0, 3)
    const items = within(section).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual(
      expected.map(
        ({ shelter, distanceMeters }) =>
          `${shelter.name}${formatDistanceWalk(distanceMeters ?? 0)}`,
      ),
    )
    expect(items[0]).toHaveTextContent(/도보 \d+분/)
  })

  it('위치 권한이 꺼져 있으면 안내하고 이름 순 3곳을 그대로 둔다', async () => {
    denyLocation()
    const { user, section } = await openShelters()

    await user.click(
      await within(section).findByRole('button', { name: '내 위치로 찾기' }),
    )

    expect(await within(section).findByRole('status')).toHaveTextContent(
      '위치 권한이 꺼져 있어요. 설정에서 켜면 가까운 순으로 볼 수 있어요.',
    )
    expect(within(section).getAllByRole('listitem')[0]).toHaveTextContent(
      mockDaeguBukguShelters[0].name ?? '',
    )
  })

  it('불러오는 동안 안내를 읽어 준다', async () => {
    server.use(http.get(SHELTERS, () => new Promise<never>(() => {})))
    const { section } = await openShelters()

    expect(within(section).getByRole('status')).toHaveTextContent(
      '대피소를 찾고 있어요.',
    )
    expect(within(section).queryByRole('button')).not.toBeInTheDocument()
  })

  it('우리 동네 대피소가 없으면 빈 안내를 보여 준다', async () => {
    server.use(http.get(SHELTERS, () => HttpResponse.json([])))
    const { section } = await openShelters()

    expect(
      await within(section).findByText('우리 동네 대피소를 아직 못 찾았어요.'),
    ).toBeInTheDocument()
    expect(within(section).queryByRole('button')).not.toBeInTheDocument()
  })

  it('못 불러오면 다시 불러올 수 있다', async () => {
    // 나중에 넣은 핸들러가 먼저 응답한다. 처음 한 번만 실패하고, 다시 부르면 성공한다.
    server.use(
      http.get(SHELTERS, () => HttpResponse.json(mockDaeguBukguShelters)),
    )
    server.use(
      http.get(
        SHELTERS,
        () => HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 }),
        { once: true },
      ),
    )
    const { user, section } = await openShelters()

    const alert = await within(section).findByRole('alert')
    expect(alert).toHaveTextContent('대피소를 못 불러왔어요.')
    await user.click(
      within(alert).getByRole('button', { name: '대피소 다시 불러오기' }),
    )
    expect(await within(section).findAllByRole('listitem')).toHaveLength(3)
  })

  it('인터넷이 끊기면 오프라인 안내를 보여 준다', async () => {
    server.use(http.get(SHELTERS, () => HttpResponse.error()))
    const { section } = await openShelters()

    expect(await within(section).findByRole('alert')).toHaveTextContent(
      '인터넷이 안 돼서 대피소를 못 불러왔어요.',
    )
  })
})

describe('평상시 홈 첫 방문 인사 모션', () => {
  it('평상시(K-01)를 처음 볼 때만 퍼지는 원이 나오고, 다시 돌아오면 나오지 않는다', async () => {
    server.use(...scenarios.empty)
    const first = renderHome()
    expect(
      await screen.findByRole(
        'heading',
        { name: '안녕! 나는 안전친구 또또야' },
        FIRST_SCREEN,
      ),
    ).toBeInTheDocument()
    expect(first.container.querySelectorAll('[data-hero-ripple]')).toHaveLength(
      1,
    )
    first.unmount()

    const second = renderHome()
    expect(
      await screen.findByRole(
        'heading',
        { name: '안녕! 나는 안전친구 또또야' },
        FIRST_SCREEN,
      ),
    ).toBeInTheDocument()
    expect(
      second.container.querySelectorAll('[data-hero-ripple]'),
    ).toHaveLength(0)
  })

  it('재난 알림으로 먼저 들어왔다 나간 뒤 처음 평상시(K-01)를 보면 인사가 나온다', async () => {
    const alertVisit = renderHome()
    await screen.findByRole('button', { name: '괜찮아요!' }, FIRST_SCREEN)
    alertVisit.unmount()

    server.use(...scenarios.empty)
    const firstIdle = renderHome()
    expect(
      await screen.findByRole(
        'heading',
        { name: '안녕! 나는 안전친구 또또야' },
        FIRST_SCREEN,
      ),
    ).toBeInTheDocument()
    expect(
      firstIdle.container.querySelectorAll('[data-hero-ripple]'),
    ).toHaveLength(1)
  })
})

describe('K-02 소리로 듣기 버튼', () => {
  afterEach(() => setVoiceEnvironment(null))

  it('누르면 화면 제목 문장을 읽고, 끝나면 다시 듣기가 된다', async () => {
    const fake = createFakeVoiceEnvironment()
    setVoiceEnvironment(fake)
    const user = userEvent.setup()
    renderHome()

    await user.click(
      await screen.findByRole('button', { name: '소리로 듣기' }, FIRST_SCREEN),
    )

    const title = screen.getByRole('heading', { level: 2, name: /흔들/ })
    await waitFor(() =>
      expect(fake.calls).toContainEqual({
        kind: 'speak',
        text: title.textContent,
      }),
    )
    expect(
      await screen.findByRole('button', { name: '읽고 있어요' }),
    ).toBeInTheDocument()

    act(() => fake.finish())
    expect(
      await screen.findByRole('button', { name: '다시 듣기' }),
    ).toBeInTheDocument()
  })

  it('괜찮아요를 눌러 K-04 가 되면 버튼이 사라지고 읽기를 멈춘다', async () => {
    const fake = createFakeVoiceEnvironment()
    setVoiceEnvironment(fake)
    const user = userEvent.setup()
    renderHome()

    await user.click(
      await screen.findByRole('button', { name: '소리로 듣기' }, FIRST_SCREEN),
    )
    const beforeSafe = fake.calls.length
    await user.click(screen.getByRole('button', { name: '괜찮아요!' }))
    await screen.findByRole('heading', { level: 2, name: SAFE_TITLE })

    expect(
      screen.queryByRole('button', { name: /소리로 듣기|다시 듣기/ }),
    ).not.toBeInTheDocument()
    // 괜찮아요를 누른 뒤에 멈췄는지 본다(앞의 문장 바뀜 때 부른 stop 은 세지 않는다).
    expect(fake.calls.slice(beforeSafe)).toContainEqual({ kind: 'stop' })
  })

  it('음성 응답이 실패했는데 브라우저 음성도 없으면 버튼이 사라진다', async () => {
    setVoiceEnvironment(createFakeVoiceEnvironment({ speechSupported: false }))
    let voiceResponded = false
    const onResponse = ({ request }: { request: Request }) => {
      if (new URL(request.url).pathname.endsWith('/voice')) {
        voiceResponded = true
      }
    }
    server.events.on('response:mocked', onResponse)
    try {
      renderHome()

      // 응답이 오기 전에는 아직 읽어 줄 수 있어 보여서 버튼이 있다.
      const button = await screen.findByRole(
        'button',
        { name: '소리로 듣기' },
        FIRST_SCREEN,
      )
      await waitFor(() => expect(voiceResponded).toBe(true))
      // 응답(503)이 오고 읽을 방법이 없다고 정해지면 사라진다.
      await waitFor(() => expect(button).not.toBeInTheDocument())
      expect(
        screen.queryByRole('button', { name: /소리로 듣기|다시 듣기/ }),
      ).not.toBeInTheDocument()
    } finally {
      server.events.removeListener('response:mocked', onResponse)
    }
  })
})
