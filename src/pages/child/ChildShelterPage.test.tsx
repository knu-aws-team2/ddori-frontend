import { onlineManager } from '@tanstack/react-query'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/routes'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { childToken } from '@/mocks/token'
import { markAlertRedirected } from '@/entities/alert/redirected'
import { clearAccessToken, setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

const SHELTERS_PATH = '/api/children/me/shelters'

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

// 이 파일은 알림이 아니라 화면을 확인한다. 기본 목데이터의 응답 전 지진 알림(5번)이 홈으로 보내지 않도록 이미 보낸 기록을 남긴다.
beforeEach(() => {
  setAccessToken(childToken(10))
  markAlertRedirected(5)
  // 각자 .env.local 에 키를 넣어 두어도 테스트는 키 없이 시작한다.
  vi.stubEnv('VITE_TMAP_APP_KEY', '')
})

afterEach(() => {
  clearAccessToken()
  vi.unstubAllEnvs()
  onlineManager.setOnline(true)
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: originalGeolocation,
  })
})

describe('K-08 대피소 탭 (/child/shelter)', () => {
  it('헤더, 가까운 대피소 제목, 지도 자리, 대피소 카드 목록을 보여 주고 진입 시 위치 권한을 묻지 않는다', async () => {
    const getCurrentPosition = vi.fn()
    mockGeolocation(getCurrentPosition)

    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })

    expect(await screen.findByText('김아이')).toBeInTheDocument()
    // 대피소 탭 헤더에는 등급 배지를 두지 않는다(#88).
    expect(screen.queryByText(/LV\./)).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 2, name: '가까운 대피소' }),
    ).toBeInTheDocument()

    const list = await screen.findByRole('list', { name: '대피소 목록' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(5)
    expect(
      screen.getByRole('img', { name: '경진초등학교 위치 지도' }),
    ).toBeInTheDocument()
    expect(
      within(list).getByRole('button', {
        name: '산격초등학교, 운동장, 대구광역시 북구 산격로10길 14',
      }),
    ).toBeInTheDocument()
    // 첫 카드가 골라져 있고, 지도 아래에 같은 이름과 주소를 다시 쓰지 않는다.
    expect(
      within(list).getByRole('button', { name: /^경진초등학교/ }),
    ).toHaveAttribute('aria-pressed', 'true')
    const mapSection = screen.getByRole('region', { name: '대피소 지도' })
    expect(
      within(mapSection).queryByText('경진초등학교'),
    ).not.toBeInTheDocument()
    expect(
      within(mapSection).queryByText(/대구광역시 북구 경진로12길 5/),
    ).not.toBeInTheDocument()
    // 위치를 찾기 전 카드 설명(유형, 주소)은 한 줄로 줄인다.
    expect(
      within(list).getByText('운동장, 대구광역시 북구 경진로12길 5'),
    ).toHaveClass('truncate')
    // 위치를 찾기 전에는 이름 순서라, 가까운 순이 아니라는 것을 알려 준다.
    expect(screen.getByRole('status')).toHaveTextContent(
      '내 위치로 찾기를 누르면 가까운 곳부터 보여 줘요.',
    )

    // 아이 위치 권한은 미리 묻지 않는다.
    expect(getCurrentPosition).not.toHaveBeenCalled()
  })

  it('대피소 카드를 누르면 지도 핀과 선택된 카드가 바뀐다', async () => {
    const user = userEvent.setup()
    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })

    const list = await screen.findByRole('list', { name: '대피소 목록' })
    const pinBefore = document.querySelector('[data-map-pin]') as HTMLElement
    const posBefore = `${pinBefore.style.left},${pinBefore.style.top}`

    await user.click(
      within(list).getByRole('button', {
        name: '산격초등학교, 운동장, 대구광역시 북구 산격로10길 14',
      }),
    )

    expect(
      screen.getByRole('img', { name: '산격초등학교 위치 지도' }),
    ).toBeInTheDocument()
    expect(
      within(list).getByRole('button', { name: /^산격초등학교/ }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      within(list).getByRole('button', { name: /^경진초등학교/ }),
    ).toHaveAttribute('aria-pressed', 'false')

    const pinAfter = document.querySelector('[data-map-pin]') as HTMLElement
    const posAfter = `${pinAfter.style.left},${pinAfter.style.top}`
    expect(posAfter).not.toBe(posBefore)
  })

  it('고른 대피소를 카카오맵에서 자세히 보는 작은 링크를 새 창으로 열고, 다른 카드를 고르면 링크가 바뀐다', async () => {
    const user = userEvent.setup()
    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })

    const list = await screen.findByRole('list', { name: '대피소 목록' })
    const link = screen.getByRole('link', {
      name: '경진초등학교까지 가는 길, 카카오맵에서 자세히 보기 (새 창)',
    })
    expect(link).toHaveAttribute(
      'href',
      `https://map.kakao.com/link/to/${encodeURIComponent('경진초등학교')},35.89190519,128.6178959`,
    )
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(link).toHaveTextContent('카카오맵에서 자세히 보기')
    // 큰 버튼이 아니라 작은 보조 링크다.
    expect(link).toHaveClass('text-meta')

    await user.click(
      within(list).getByRole('button', { name: /^산격초등학교/ }),
    )

    expect(
      screen.getByRole('link', {
        name: '산격초등학교까지 가는 길, 카카오맵에서 자세히 보기 (새 창)',
      }),
    ).toHaveAttribute(
      'href',
      `https://map.kakao.com/link/to/${encodeURIComponent('산격초등학교')},35.89441673,128.606952`,
    )
    expect(
      screen.queryByRole('link', { name: /^경진초등학교까지/ }),
    ).not.toBeInTheDocument()
  })

  it('내 위치를 찾아도 카카오맵 링크에는 아이의 현재 위치를 넣지 않는다', async () => {
    const user = userEvent.setup()
    mockGeolocation((success) => {
      success({
        coords: { latitude: 35.8951, longitude: 128.6083 },
      } as GeolocationPosition)
    })

    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })

    await user.click(
      await screen.findByRole('button', { name: '내 위치로 찾기' }),
    )
    await screen.findByRole('button', { name: '가까운 순' })

    const href =
      screen
        .getByRole('link', { name: /까지 가는 길, 카카오맵에서 자세히 보기/ })
        .getAttribute('href') ?? ''
    expect(href).toMatch(/^https:\/\/map\.kakao\.com\/link\/to\//)
    expect(href).not.toContain('35.8951')
    expect(href).not.toContain('128.6083')
  })

  it('내 위치로 찾기를 누르면 기기 안에서 거리를 계산해 가까운 순으로 정렬하고 도보 시간을 보여 준다', async () => {
    const user = userEvent.setup()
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

    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })

    const locateButton = await screen.findByRole('button', {
      name: '내 위치로 찾기',
    })
    await user.click(locateButton)

    expect(
      await screen.findByRole('button', { name: '가까운 순' }),
    ).toBeInTheDocument()

    const list = screen.getByRole('list', { name: '대피소 목록' })
    const buttons = within(list).getAllByRole('button')
    expect(buttons[0]).toHaveAccessibleName(
      /^산격초등학교, \d+m, 도보 \d+분, 운동장, 대구광역시 북구 산격로10길 14$/,
    )
    // 거리를 보여 줘도 종류와 주소는 한 줄로 남긴다.
    expect(
      within(buttons[0]).getByText('운동장, 대구광역시 북구 산격로10길 14'),
    ).toHaveClass('truncate')
    // 걸리는 시간은 크고 진한 글자로 보여 준다.
    expect(within(buttons[0]).getByText(/^\d+m, 도보 \d+분$/)).toHaveClass(
      'text-label',
      'font-bold',
    )
    expect(
      screen.getByRole('img', { name: '산격초등학교 위치 지도' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('위치 권한이 거부돼도 목록은 유지하고 안내 문구를 보여 준다', async () => {
    const user = userEvent.setup()
    mockGeolocation((_success, error) => {
      error?.({
        code: 1,
        message: 'User denied Geolocation',
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      })
    })

    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })

    await user.click(
      await screen.findByRole('button', { name: '내 위치로 찾기' }),
    )

    expect(screen.getByRole('status')).toHaveTextContent(
      '위치 권한이 꺼져 있어요',
    )
    expect(
      screen.getByRole('list', { name: '대피소 목록' }),
    ).toBeInTheDocument()
    // 위치 권한이 없어도 길 안내는 대피소 좌표만으로 쓸 수 있다.
    expect(
      screen.getByRole('link', {
        name: /까지 가는 길, 카카오맵에서 자세히 보기/,
      }),
    ).toBeInTheDocument()
  })

  it('고른 대피소에 좌표가 없으면 카카오맵 링크를 두지 않는다', async () => {
    server.use(
      http.get(SHELTERS_PATH, () =>
        HttpResponse.json([
          { id: 1, name: '좌표 없는 대피소', address: '대구광역시 북구 1' },
        ]),
      ),
    )
    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })

    expect(
      await screen.findByRole('list', { name: '대피소 목록' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: /카카오맵에서 자세히 보기/ }),
    ).not.toBeInTheDocument()
  })

  it('대피소가 많아도 5곳만 보여 주고 더 보기 버튼은 없다', async () => {
    const manyShelters = Array.from({ length: 12 }, (_, index) => ({
      id: index + 1,
      name: `대피소 ${String(index + 1).padStart(2, '0')}`,
      address: `대구광역시 북구 안전로 ${index + 1}`,
      latitude: 35.89 + index * 0.001,
      longitude: 128.6 + index * 0.001,
      type: '운동장',
    }))
    server.use(http.get(SHELTERS_PATH, () => HttpResponse.json(manyShelters)))

    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })

    const list = await screen.findByRole('list', { name: '대피소 목록' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(5)
    expect(
      screen.queryByRole('button', { name: /대피소 더 보기/ }),
    ).not.toBeInTheDocument()
  })

  it('내 위치로 찾으면 가까운 5곳만 남고 지도는 그중 가장 가까운 곳을 보여 준다', async () => {
    const user = userEvent.setup()
    // 이름 순서와 거리 순서를 반대로 둔다. 대피소 12가 내 위치에서 가장 가깝다.
    const manyShelters = Array.from({ length: 12 }, (_, index) => ({
      id: index + 1,
      name: `대피소 ${String(index + 1).padStart(2, '0')}`,
      address: `대구광역시 북구 안전로 ${index + 1}`,
      latitude: 35.89 + index * 0.001,
      longitude: 128.6 + index * 0.001,
      type: '운동장',
    }))
    server.use(http.get(SHELTERS_PATH, () => HttpResponse.json(manyShelters)))
    mockGeolocation((success) => {
      success({
        coords: { latitude: 35.902, longitude: 128.612 },
      } as GeolocationPosition)
    })

    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })

    const list = await screen.findByRole('list', { name: '대피소 목록' })
    // 위치를 찾기 전에 고른 대피소 01 은 정렬 뒤 5곳 밖으로 밀린다.
    await user.click(within(list).getByRole('button', { name: /대피소 01/ }))
    expect(
      screen.getByRole('img', { name: '대피소 01 위치 지도' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '내 위치로 찾기' }))

    expect(
      await screen.findByRole('img', { name: '대피소 12 위치 지도' }),
    ).toBeInTheDocument()
    const buttons = within(list).getAllByRole('button')
    expect(buttons).toHaveLength(5)
    expect(buttons[0]).toHaveAccessibleName(/대피소 12/)
    expect(
      within(list).queryByRole('button', { name: /대피소 01/ }),
    ).not.toBeInTheDocument()
  })

  it('빈 상태에서 다시 찾기를 누르면 대피소를 다시 조회한다', async () => {
    const user = userEvent.setup()
    let calls = 0
    server.use(
      http.get(SHELTERS_PATH, async () => {
        calls += 1
        if (calls > 1) await delay(100)
        return HttpResponse.json([])
      }),
    )
    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })

    const retry = await screen.findByRole('button', { name: '다시 찾기' })
    expect(calls).toBe(1)
    await user.click(retry)
    await waitFor(() => expect(calls).toBe(2))
    // 다시 찾는 동안에는 찾는 중이라고 알려 준다.
    expect(screen.getByRole('status')).toHaveTextContent('다시 찾고 있어요')
    expect(
      await screen.findByText('우리 동네 대피소가 아직 없어요'),
    ).toBeInTheDocument()
  })

  it('빈 상태에서 인터넷이 끊긴 채 다시 찾기를 누르면 인터넷 안내를 보여 준다', async () => {
    const user = userEvent.setup()
    server.use(...scenarios.empty)
    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })

    const retry = await screen.findByRole('button', { name: '다시 찾기' })
    act(() => {
      onlineManager.setOnline(false)
    })
    await user.click(retry)
    expect(await screen.findByText('인터넷이 끊겼어요')).toBeInTheDocument()
  })

  it('목록이 비면 빈 상태를, 오류면 다시 불러오기를 보여 준다', async () => {
    server.use(...scenarios.empty)
    const { unmount } = renderWithProviders(routes, {
      initialEntries: ['/child/shelter'],
    })
    expect(
      await screen.findByText('우리 동네 대피소가 아직 없어요'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '다시 찾기' }),
    ).toBeInTheDocument()
    // 찾을 대피소가 없으면 위치 안내도, 카카오맵 링크도 두지 않는다.
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: /카카오맵에서 자세히 보기/ }),
    ).not.toBeInTheDocument()
    unmount()

    server.use(
      http.get(SHELTERS_PATH, () =>
        HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 }),
      ),
    )
    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })
    expect(
      await screen.findByText('대피소를 불러오지 못했어요'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '다시 불러오기' }),
    ).toBeInTheDocument()
  })

  it('오프라인이면 인터넷 안내를 보여 주고, 다시 연결되면 대피소 목록을 불러온다', async () => {
    onlineManager.setOnline(false)
    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })

    expect(await screen.findByText('인터넷이 끊겼어요')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '다시 불러오기' }),
    ).toBeInTheDocument()

    act(() => {
      onlineManager.setOnline(true)
    })
    expect(
      await screen.findByRole('list', { name: '대피소 목록' }),
    ).toBeInTheDocument()
  })
})
