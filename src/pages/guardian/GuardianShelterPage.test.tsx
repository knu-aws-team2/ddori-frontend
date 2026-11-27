import { onlineManager } from '@tanstack/react-query'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/routes'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { guardianToken } from '@/mocks/token'
import { clearAccessToken, setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

const CHILDREN_PATH = '/api/guardians/me/children'
const SHELTERS_PATH = '/api/guardians/me/children/:childId/shelters'

const originalGeolocation = navigator.geolocation

function mockGeolocation(
  getCurrentPosition: Geolocation['getCurrentPosition'],
) {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition,
      watchPosition: vi.fn(),
      clearWatch: vi.fn(),
    } satisfies Geolocation,
  })
}

function renderShelter() {
  const user = userEvent.setup()
  renderWithProviders(routes, { initialEntries: ['/guardian/shelter'] })
  return { user }
}

const shelterList = () => screen.findByRole('list', { name: '대피소 목록' })

beforeEach(() => {
  setAccessToken(guardianToken())
  vi.stubEnv('VITE_TMAP_APP_KEY', '')
})

afterEach(() => {
  onlineManager.setOnline(true)
  clearAccessToken()
  vi.unstubAllEnvs()
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: originalGeolocation,
  })
})

describe('보호자 대피소 탭 (/guardian/shelter)', () => {
  it('첫째 아이 동네 대피소를 분홍 카드로 보여 주고, 진입 시 위치 권한을 묻지 않는다', async () => {
    const getCurrentPosition = vi.fn()
    mockGeolocation(getCurrentPosition)
    renderShelter()

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: '김아이 동네 대피소',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('대구광역시 북구')).toBeVisible()
    expect(screen.getByText('김아이 보호자')).toBeVisible()

    const list = within(await shelterList())
    const buttons = list.getAllByRole('button')
    expect(buttons).toHaveLength(5)
    expect(buttons[0]).toHaveAccessibleName(/^경진초등학교, /)
    expect(buttons[0]).toHaveClass('bg-guardian-soft')
    expect(screen.getByRole('region', { name: '대피소 지도' })).toHaveClass(
      'bg-guardian-soft',
    )
    expect(screen.getByRole('status')).toHaveTextContent(
      '지금은 이름 순서예요. 내 위치로 찾기를 누르면 내 위치에서 가까운 곳부터 보여 드려요.',
    )
    expect(getCurrentPosition).not.toHaveBeenCalled()
  })

  it('아이가 둘 이상이면 이름으로 골라 그 아이 동네를 보고, 지역 없는 아이는 이유를 알려 준다', async () => {
    const { user } = renderShelter()
    const picker = within(
      await screen.findByRole('group', { name: '대피소를 볼 아이' }),
    )
    expect(picker.getByRole('button', { name: '김아이' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await shelterList()

    const second = picker.getByRole('button', { name: '김둘째' })
    second.focus()
    await user.keyboard('{Enter}')
    expect(second).toHaveFocus()

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: '김둘째 동네 대피소',
      }),
    ).toBeInTheDocument()
    expect(await screen.findByText('김둘째의 지역이 아직 없어요')).toBeVisible()
    // 지역이 없으면 다시 찾아도 같아서 다시 찾기 버튼을 두지 않는다.
    expect(
      screen.queryByRole('button', { name: '다시 찾기' }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('김둘째 보호자')).toBeVisible()
  })

  it('아이가 한 명이면 아이 고르기를 숨긴다', async () => {
    server.use(
      http.get(CHILDREN_PATH, () =>
        HttpResponse.json([
          { id: 10, name: '김아이', regionName: '대구광역시 북구' },
        ]),
      ),
    )
    renderShelter()
    await shelterList()
    expect(
      screen.queryByRole('group', { name: '대피소를 볼 아이' }),
    ).not.toBeInTheDocument()
  })

  it('더 보기를 누르면 나머지 대피소를 펼치고, 접기로 다시 5곳만 남긴다', async () => {
    const { user } = renderShelter()
    const list = within(await shelterList())
    expect(list.getAllByRole('listitem')).toHaveLength(5)

    const more = screen.getByRole('button', { name: '1곳 더 보기' })
    expect(more).toHaveAttribute('aria-expanded', 'false')
    await user.click(more)

    expect(list.getAllByRole('listitem')).toHaveLength(6)
    const less = screen.getByRole('button', { name: '접기' })
    expect(less).toHaveAttribute('aria-expanded', 'true')
    await user.click(less)
    expect(list.getAllByRole('listitem')).toHaveLength(5)
  })

  it('내 위치로 찾으면 보호자 위치에서 가까운 순으로 정렬하고 그 기준을 알려 준다', async () => {
    // 산격초등학교(35.8944, 128.6070) 바로 옆 좌표
    mockGeolocation((success) => {
      success({
        coords: {
          latitude: 35.8945,
          longitude: 128.607,
          accuracy: 15,
          altitude: null,
          altitudeAccuracy: null,
          heading: null,
          speed: null,
          toJSON: () => ({}),
        },
        timestamp: Date.now(),
        toJSON: () => ({}),
      })
    })
    const { user } = renderShelter()

    await user.click(
      await screen.findByRole('button', { name: '내 위치로 찾기' }),
    )

    expect(
      await screen.findByRole('button', { name: '가까운 순' }),
    ).toBeInTheDocument()
    const buttons = within(await shelterList()).getAllByRole('button')
    expect(buttons[0]).toHaveAccessibleName(/^산격초등학교, \d+m, 도보 \d+분/)
    expect(
      screen.getByText(
        '내 위치에서 가까운 순이에요. 아이가 있는 곳과는 다를 수 있어요.',
      ),
    ).toBeVisible()
  })

  it('아이를 바꿔도 찾은 위치는 남고, 고른 아이의 id 로 조회한다', async () => {
    const requested: string[] = []
    server.events.on('request:start', ({ request }) => {
      const url = new URL(request.url)
      if (url.pathname.endsWith('/shelters')) requested.push(url.pathname)
    })
    const getCurrentPosition = vi.fn<Geolocation['getCurrentPosition']>(
      (success) =>
        success({
          coords: {
            latitude: 35.8945,
            longitude: 128.607,
            accuracy: 15,
            altitude: null,
            altitudeAccuracy: null,
            heading: null,
            speed: null,
            toJSON: () => ({}),
          },
          timestamp: Date.now(),
          toJSON: () => ({}),
        }),
    )
    mockGeolocation(getCurrentPosition)
    const { user } = renderShelter()

    await user.click(
      await screen.findByRole('button', { name: '내 위치로 찾기' }),
    )
    await screen.findByRole('button', { name: '가까운 순' })
    await user.click(screen.getByRole('button', { name: '김둘째' }))
    await user.click(screen.getByRole('button', { name: '김아이' }))

    expect(
      await screen.findByRole('button', { name: '가까운 순' }),
    ).toBeInTheDocument()
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
    expect(requested).toContain('/api/guardians/me/children/10/shelters')
    expect(requested).toContain('/api/guardians/me/children/11/shelters')
    server.events.removeAllListeners()
  })

  it('연결된 아이가 없으면 아이 등록으로 안내한다', async () => {
    server.use(...scenarios.empty)
    renderShelter()

    expect(await screen.findByText('아직 연결된 아이가 없어요')).toBeVisible()
    expect(
      screen.getByRole('heading', { level: 1, name: '대피소' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '아이 등록하기' })).toHaveAttribute(
      'href',
      '/signup/done',
    )
  })

  it('지역은 있는데 대피소가 없으면 빈 상태와 다시 찾기를 보여 준다', async () => {
    server.use(http.get(SHELTERS_PATH, () => HttpResponse.json([])))
    renderShelter()

    expect(
      await screen.findByText('이 동네 대피소 정보가 아직 없어요'),
    ).toBeVisible()
    expect(screen.getByRole('button', { name: '다시 찾기' })).toBeEnabled()
  })

  it('대피소를 불러오지 못하면 다시 불러오기로 다시 조회한다', async () => {
    let calls = 0
    server.use(
      http.get(SHELTERS_PATH, () => {
        calls += 1
        return calls === 1
          ? HttpResponse.json(
              { status: 500, code: 'INTERNAL_ERROR' },
              { status: 500 },
            )
          : HttpResponse.json([
              {
                id: 1,
                name: '하늘초등학교',
                address: '대구광역시 북구 하늘로 1',
                latitude: 35.89,
                longitude: 128.6,
                type: '운동장',
              },
            ])
      }),
    )
    const { user } = renderShelter()

    await user.click(
      await screen.findByRole('button', { name: '다시 불러오기' }),
    )
    const list = within(await shelterList())
    await waitFor(() =>
      expect(list.getByRole('button')).toHaveAccessibleName(/^하늘초등학교/),
    )
  })

  it('오프라인 첫 진입에서 연결 안내를 보여 주고 재연결하면 목록을 표시한다', async () => {
    onlineManager.setOnline(false)
    renderShelter()
    expect(
      await screen.findByText(
        '인터넷에 연결되어 있지 않아 아이 목록을 불러오지 못했어요.',
      ),
    ).toBeVisible()
    expect(
      screen.getByRole('button', { name: '아이 목록 다시 불러오기' }),
    ).toBeVisible()
    act(() => onlineManager.setOnline(true))
    expect(await shelterList()).toBeVisible()
  })

  it('아이 목록을 불러오지 못하면 다시 불러오기를 보여 준다', async () => {
    server.use(...scenarios.error)
    renderShelter()

    expect(
      await screen.findByText('아이 목록을 불러오지 못했어요.'),
    ).toBeVisible()
    expect(
      screen.getByRole('button', { name: '아이 목록 다시 불러오기' }),
    ).toBeInTheDocument()
  })
})
