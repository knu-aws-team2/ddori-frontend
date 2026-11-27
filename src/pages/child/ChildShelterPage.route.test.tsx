import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/routes'
import { TMAP_PEDESTRIAN_ENDPOINT } from '@/features/shelters/walking-route'
import { server } from '@/mocks/node'
import { mockPedestrianRoute } from '@/mocks/tmap'
import { childToken } from '@/mocks/token'
import { markAlertRedirected } from '@/entities/alert/redirected'
import { clearAccessToken, setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

// 내 위치. 가장 가까운 대피소는 남서쪽의 산격초등학교(35.89441673, 128.606952)다.
const USER = { latitude: 35.8951, longitude: 128.6083 }

const originalGeolocation = navigator.geolocation

type SeenRequest = { key: string | null; body: Record<string, string> }

/** TMAP 요청을 세고 본문을 남긴다. respond 가 없으면 기본 목업 경로를 돌려준다. */
function watchTmap(respond?: () => Response | Promise<Response>) {
  const seen: SeenRequest[] = []
  server.use(
    http.post(TMAP_PEDESTRIAN_ENDPOINT, async ({ request }) => {
      const body = (await request.json()) as Record<string, string>
      seen.push({ key: request.headers.get('appKey'), body })
      if (respond) return respond()
      return HttpResponse.json(
        mockPedestrianRoute({
          startX: Number(body.startX),
          startY: Number(body.startY),
          endX: Number(body.endX),
          endY: Number(body.endY),
        }),
      )
    }),
  )
  return seen
}

function mockGeolocation() {
  const getCurrentPosition = vi.fn((success: PositionCallback) =>
    success({ coords: USER } as GeolocationPosition),
  )
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition, watchPosition: vi.fn(), clearWatch: vi.fn() },
  })
  return getCurrentPosition
}

async function findMyLocation(user: ReturnType<typeof userEvent.setup>) {
  await user.click(
    await screen.findByRole('button', { name: '내 위치로 찾기' }),
  )
  await screen.findByRole('button', { name: '가까운 순' })
}

// 이 파일은 알림이 아니라 대피소 탭을 확인한다. 기본 목데이터의 응답 전 지진 알림(5번)이 홈으로 보내지 않도록 이미 보낸 기록을 남긴다.
beforeEach(() => {
  setAccessToken(childToken(10))
  markAlertRedirected(5)
  vi.stubEnv('VITE_TMAP_APP_KEY', 'test-tmap-key')
})

afterEach(() => {
  clearAccessToken()
  vi.unstubAllEnvs()
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: originalGeolocation,
  })
})

describe('K-08 대피소 탭 가는 길', () => {
  it('내 위치가 없으면 경로를 부르지 않고 내 위치로 찾기를 누르라는 안내는 한 번만 보여 준다', async () => {
    const getCurrentPosition = mockGeolocation()
    const seen = watchTmap()
    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })

    await screen.findByRole('list', { name: '대피소 목록' })
    expect(
      screen.getByText('내 위치로 찾기를 누르면 가까운 곳부터 보여 줘요.'),
    ).toBeInTheDocument()
    // 목록 위 안내와 같은 말을 지도 아래에 한 번 더 쓰지 않는다.
    expect(
      screen.queryByText('내 위치로 찾기를 누르면 가는 길을 보여 줘요'),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('길을 찾고 있어요')).not.toBeInTheDocument()
    expect(getCurrentPosition).not.toHaveBeenCalled()
    expect(seen).toHaveLength(0)
  })

  it('키가 없으면 경로를 부르지 않고 직선 방향과 거리로 어림해 알려 준다', async () => {
    vi.stubEnv('VITE_TMAP_APP_KEY', '')
    const user = userEvent.setup()
    mockGeolocation()
    const seen = watchTmap()
    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })

    await findMyLocation(user)

    expect(
      screen.getByText(/^남서쪽으로 약 [\d.]+k?m, 걸어서 약 \d+분$/),
    ).toBeInTheDocument()
    expect(screen.getByText('실제 길은 다를 수 있어요')).toBeInTheDocument()
    expect(seen).toHaveLength(0)
  })

  it('내 위치를 찾으면 고른 대피소까지 TMAP 보행자 경로를 불러 걸리는 시간과 거리를 보여 준다', async () => {
    const user = userEvent.setup()
    mockGeolocation()
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const seen = watchTmap(async () => {
      await gate
      return HttpResponse.json(
        mockPedestrianRoute({
          startX: USER.longitude,
          startY: USER.latitude,
          endX: 128.606952,
          endY: 35.89441673,
        }),
      )
    })
    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })

    await findMyLocation(user)

    expect(await screen.findByRole('status')).toHaveTextContent(
      '길을 찾고 있어요',
    )
    release()
    const guide = await screen.findByText(/^걸어서 \d+분, [\d.]+k?m$/)
    expect(guide).toHaveClass('text-section')
    // 고른 카드도 안내 글과 같은 실제 걷는 거리와 시간을 보여 준다.
    const [, minutes, distance] =
      /^걸어서 (\d+)분, ([\d.]+k?m)$/.exec(guide.textContent ?? '') ?? []
    const list = screen.getByRole('list', { name: '대피소 목록' })
    expect(
      within(list).getByRole('button', { name: /^산격초등학교/ }),
    ).toHaveTextContent(`${distance}, 도보 ${minutes}분`)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(
      screen.queryByText('실제 길은 다를 수 있어요'),
    ).not.toBeInTheDocument()

    expect(seen).toHaveLength(1)
    expect(seen[0].key).toBe('test-tmap-key')
    expect(seen[0].body).toMatchObject({
      startX: '128.6083',
      startY: '35.8951',
      endX: '128.60695',
      endY: '35.89442',
      startName: encodeURIComponent('내 위치'),
      endName: encodeURIComponent('산격초등학교'),
      reqCoordType: 'WGS84GEO',
      resCoordType: 'WGS84GEO',
    })
    // 위치는 요청 본문에만 담고 화면 주소와 저장소에 남기지 않는다.
    expect(window.location.href).not.toContain('35.8951')
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i) ?? ''
      expect(localStorage.getItem(key)).not.toContain('35.8951')
    }
  })

  it('경로를 못 받으면 한 번 다시 부르고, 그래도 실패하면 직선으로 대신한다', async () => {
    const user = userEvent.setup()
    mockGeolocation()
    const seen = watchTmap(() =>
      HttpResponse.json({ error: { code: 'INTERNAL' } }, { status: 500 }),
    )
    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })

    await findMyLocation(user)

    expect(
      await screen.findByText(/^남서쪽으로 약 [\d.]+k?m, 걸어서 약 \d+분$/),
    ).toBeInTheDocument()
    expect(screen.getByText('실제 길은 다를 수 있어요')).toBeInTheDocument()
    expect(seen).toHaveLength(2)
  })

  it('키가 잘못되었으면(401) 다시 부르지 않고 바로 직선으로 대신한다', async () => {
    const user = userEvent.setup()
    mockGeolocation()
    const seen = watchTmap(() =>
      HttpResponse.json(
        { error: { code: 'INVALID_API_KEY' } },
        { status: 401 },
      ),
    )
    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })

    await findMyLocation(user)

    expect(
      await screen.findByText(/^남서쪽으로 약 [\d.]+k?m, 걸어서 약 \d+분$/),
    ).toBeInTheDocument()
    expect(seen).toHaveLength(1)
  })

  it('위치 권한이 꺼져 있으면 경로를 부르지 않고 카카오맵에서 길을 보라고 알려 준다', async () => {
    const user = userEvent.setup()
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (
          _success: PositionCallback,
          failure: PositionErrorCallback,
        ) => failure({ code: 1 } as GeolocationPositionError),
        watchPosition: vi.fn(),
        clearWatch: vi.fn(),
      },
    })
    const seen = watchTmap()
    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })

    await user.click(
      await screen.findByRole('button', { name: '내 위치로 찾기' }),
    )

    expect(
      await screen.findByText(
        '위치를 켜지 않아서 길을 그리지 못해요. 카카오맵에서 길을 볼 수 있어요',
      ),
    ).toBeInTheDocument()
    expect(
      screen.queryByText('내 위치로 찾기를 누르면 가는 길을 보여 줘요'),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /카카오맵에서 자세히 보기/ }),
    ).toBeInTheDocument()
    expect(seen).toHaveLength(0)
  })

  it('다른 대피소를 고르면 그 대피소까지 경로를 다시 부른다', async () => {
    const user = userEvent.setup()
    mockGeolocation()
    const seen = watchTmap()
    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })

    await findMyLocation(user)
    await screen.findByText(/^걸어서 \d+분, [\d.]+k?m$/)
    expect(seen).toHaveLength(1)

    const list = screen.getByRole('list', { name: '대피소 목록' })
    await user.click(within(list).getByRole('button', { name: /^산격중학교/ }))

    await waitFor(() => expect(seen).toHaveLength(2))
    expect(seen[1].body).toMatchObject({
      endX: '128.60891',
      endY: '35.90251',
      endName: encodeURIComponent('산격중학교'),
    })
    expect(
      await screen.findByText(/^걸어서 \d+분, [\d.]+k?m$/),
    ).toBeInTheDocument()
  })
})
