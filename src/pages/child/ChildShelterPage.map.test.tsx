import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/routes'
import { childToken } from '@/mocks/token'
import { clearAccessToken, setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

// jsdom 에는 WebGL 이 없어 maplibre-gl 을 흉내 낸다. 실제 타일 서버에는 요청하지 않는다.
const fake = vi.hoisted(() => {
  type Handler = (event?: unknown) => void
  type LngLat = [number, number]

  class FakeMap {
    options: { container: HTMLElement; style: unknown } & Record<
      string,
      unknown
    >
    handlers = new Map<string, Handler[]>()
    fitBounds = vi.fn()
    easeTo = vi.fn()
    flyTo = vi.fn()
    remove = vi.fn()
    touchZoomRotate = { disableRotation: vi.fn() }
    keyboard = { disableRotation: vi.fn() }

    constructor(options: FakeMap['options']) {
      state.createAttempts += 1
      if (state.throwOnCreate) throw new Error('Failed to initialize WebGL')
      this.options = options
      state.maps.push(this)
    }

    on(type: string, handler: Handler) {
      this.handlers.set(type, [...(this.handlers.get(type) ?? []), handler])
      return this
    }

    fire(type: string, event?: unknown) {
      for (const handler of this.handlers.get(type) ?? []) handler(event)
    }
  }

  class FakeMarker {
    element: HTMLElement
    lngLat: LngLat | null = null
    removed = false

    constructor(options: { element: HTMLElement }) {
      this.element = options.element
      state.markers.push(this)
    }

    setLngLat(lngLat: LngLat) {
      this.lngLat = lngLat
      return this
    }

    setOffset() {
      return this
    }

    addTo(map: FakeMap) {
      map.options.container.append(this.element)
      return this
    }

    remove() {
      this.removed = true
      this.element.remove()
      return this
    }
  }

  class FakeLngLatBounds {
    points: LngLat[]

    constructor(sw: LngLat, ne: LngLat) {
      this.points = [sw, ne]
    }

    extend(point: LngLat) {
      this.points.push(point)
      return this
    }
  }

  const state = {
    maps: [] as FakeMap[],
    markers: [] as FakeMarker[],
    throwOnCreate: false,
    createAttempts: 0,
    FakeMap,
    FakeMarker,
    FakeLngLatBounds,
  }
  return state
})

vi.mock('maplibre-gl', () => ({
  Map: fake.FakeMap,
  Marker: fake.FakeMarker,
  LngLatBounds: fake.FakeLngLatBounds,
  setWorkerUrl: vi.fn(),
}))

const originalGeolocation = navigator.geolocation

function stubWebGL2(available = true) {
  vi.stubGlobal('WebGL2RenderingContext', class {})
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    available ? ({} as RenderingContext) : null,
  )
}

function activeMarkers() {
  return fake.markers.filter((marker) => !marker.removed)
}

async function renderReadyMap() {
  renderWithProviders(routes, { initialEntries: ['/child/shelter'] })
  await screen.findByRole('list', { name: '대피소 목록' })
  await waitFor(() => expect(fake.maps).toHaveLength(1))
  const map = fake.maps[0]
  // 지도 코드를 받는 동안에는 지금의 지도 자리 그림이 보인다.
  expect(
    screen.getByRole('img', { name: '경진초등학교 위치 지도' }),
  ).toBeInTheDocument()
  act(() => map.fire('idle'))
  const region = screen.getByRole('region', { name: '가까운 대피소 지도' })
  return { map, region }
}

beforeEach(() => {
  setAccessToken(childToken(10))
  fake.maps.length = 0
  fake.markers.length = 0
  fake.throwOnCreate = false
  fake.createAttempts = 0
})

afterEach(() => {
  clearAccessToken()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: originalGeolocation,
  })
})

describe('K-08 대피소 탭 실제 지도', () => {
  it('지도를 그리면 지도 자리 그림을 치우고 대피소 5곳을 핀 버튼으로 보여 준다', async () => {
    stubWebGL2()
    const { map, region } = await renderReadyMap()

    expect(
      screen.queryByRole('img', { name: /위치 지도$/ }),
    ).not.toBeInTheDocument()
    const pins = within(region).getAllByRole('button')
    expect(pins.map((pin) => pin.getAttribute('aria-label'))).toEqual([
      '경진초등학교',
      '복현초등학교',
      '북대구초등학교',
      '산격중학교',
      '산격초등학교',
    ])
    expect(activeMarkers()).toHaveLength(5)
    // 첫 카드가 골라져 있고 그 핀만 강조한다.
    expect(
      within(region).getByRole('button', { name: '경진초등학교' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      within(region).getByRole('button', { name: '산격초등학교' }),
    ).toHaveAttribute('aria-pressed', 'false')
    // 처음에는 5곳이 다 보이게 여백을 두고 맞춘다.
    expect(map.fitBounds).toHaveBeenCalledTimes(1)
    const [bounds, options] = map.fitBounds.mock.calls[0]
    expect(
      (bounds as InstanceType<typeof fake.FakeLngLatBounds>).points,
    ).toEqual(
      expect.arrayContaining([
        [128.6178959, 35.89190519],
        [128.606952, 35.89441673],
        [128.6098332, 35.90391217],
      ]),
    )
    expect(options).toMatchObject({ animate: false })
    expect(options.padding).toBeDefined()
    // 목록과 가는 길 보기는 지도와 함께 그대로 있다.
    expect(
      screen.getByRole('link', { name: /까지 가는 길 보기/ }),
    ).toBeInTheDocument()
  })

  it('기본 지도는 오픈스트리트맵 래스터 타일이고 출처를 보여 준다', async () => {
    stubWebGL2()
    const { map } = await renderReadyMap()

    expect(map.options.attributionControl).toEqual({ compact: false })
    expect(map.options.style).toMatchObject({
      version: 8,
      sources: {
        osm: {
          type: 'raster',
          tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
          tileSize: 256,
          maxzoom: 19,
          attribution: expect.stringContaining('OpenStreetMap'),
        },
      },
    })
  })

  it('VITE_MAP_STYLE_URL 이 있으면 그 스타일 URL 을 쓴다', async () => {
    stubWebGL2()
    vi.stubEnv(
      'VITE_MAP_STYLE_URL',
      'https://maps.example.test/styles/Standard/descriptor?key=test',
    )
    const { map } = await renderReadyMap()

    expect(map.options.style).toBe(
      'https://maps.example.test/styles/Standard/descriptor?key=test',
    )
  })

  it('카드를 고르면 지도가 그 대피소로 부드럽게 옮겨 가고 핀 강조가 바뀐다', async () => {
    stubWebGL2()
    const user = userEvent.setup()
    const { map, region } = await renderReadyMap()
    const list = screen.getByRole('list', { name: '대피소 목록' })

    await user.click(
      within(list).getByRole('button', { name: /^산격초등학교/ }),
    )

    expect(map.easeTo).toHaveBeenCalledTimes(1)
    expect(map.easeTo.mock.calls[0][0]).toMatchObject({
      center: [128.606952, 35.89441673],
    })
    expect(
      within(region).getByRole('button', { name: '산격초등학교' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      within(region).getByRole('button', { name: '경진초등학교' }),
    ).toHaveAttribute('aria-pressed', 'false')
    // 핀을 다시 만들지 않는다(키보드 초점을 지킨다).
    expect(fake.markers).toHaveLength(5)
  })

  it('핀을 누르면 카드 선택과 가는 길 보기가 그 대피소로 바뀐다', async () => {
    stubWebGL2()
    const user = userEvent.setup()
    const { region } = await renderReadyMap()

    await user.click(
      within(region).getByRole('button', { name: '복현초등학교' }),
    )

    const list = screen.getByRole('list', { name: '대피소 목록' })
    expect(
      within(list).getByRole('button', { name: /^복현초등학교/ }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      within(list).getByRole('button', { name: /^경진초등학교/ }),
    ).toHaveAttribute('aria-pressed', 'false')
    expect(
      screen.getByRole('link', {
        name: '복현초등학교까지 가는 길 보기 (지도 앱이 열려요)',
      }),
    ).toBeInTheDocument()
  })

  it('내 위치를 찾으면 내 위치 점을 더하고 5곳과 내 위치가 다 보이게 다시 맞춘다', async () => {
    stubWebGL2()
    const user = userEvent.setup()
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (success: PositionCallback) =>
          success({
            coords: { latitude: 35.8951, longitude: 128.6083 },
          } as GeolocationPosition),
        watchPosition: vi.fn(),
        clearWatch: vi.fn(),
      },
    })
    const { map, region } = await renderReadyMap()

    await user.click(screen.getByRole('button', { name: '내 위치로 찾기' }))
    await screen.findByRole('button', { name: '가까운 순' })

    expect(within(region).getByRole('img', { name: '내 위치' })).toBeVisible()
    expect(within(region).getAllByRole('button')).toHaveLength(5)
    // 대피소 5곳과 내 위치
    expect(activeMarkers()).toHaveLength(6)
    expect(map.fitBounds).toHaveBeenCalledTimes(2)
    const [bounds, options] = map.fitBounds.mock.calls[1]
    expect(
      (bounds as InstanceType<typeof fake.FakeLngLatBounds>).points,
    ).toEqual(expect.arrayContaining([[128.6083, 35.8951]]))
    expect(options).toMatchObject({ animate: true })
    // 내 위치는 화면 지도에만 둔다.
    expect(window.location.href).not.toContain('35.8951')
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i) ?? ''
      expect(localStorage.getItem(key)).not.toContain('35.8951')
    }
  })

  it('첫 화면을 그리기 전에 지도 오류가 나면 지도 자리 그림으로 돌아가고 목록은 그대로다', async () => {
    stubWebGL2()
    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })
    await screen.findByRole('list', { name: '대피소 목록' })
    await waitFor(() => expect(fake.maps).toHaveLength(1))
    const map = fake.maps[0]

    act(() => map.fire('error', { error: new Error('tile failed') }))

    expect(
      screen.getByRole('img', { name: '경진초등학교 위치 지도' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('region', { name: '가까운 대피소 지도' }),
    ).not.toBeInTheDocument()
    expect(document.querySelector('[data-shelter-map]')).toBeNull()
    expect(map.remove).toHaveBeenCalled()
    expect(
      screen.getByRole('link', { name: /까지 가는 길 보기/ }),
    ).toBeInTheDocument()
  })

  it('WebGL 이 끊기면 지도 자리 그림으로 돌아간다', async () => {
    stubWebGL2()
    const { map } = await renderReadyMap()

    act(() => map.fire('webglcontextlost'))

    expect(
      screen.getByRole('img', { name: '경진초등학교 위치 지도' }),
    ).toBeInTheDocument()
    expect(map.remove).toHaveBeenCalled()
  })

  it('지도를 만들다 오류가 나면 지도 자리 그림을 둔다', async () => {
    stubWebGL2()
    fake.throwOnCreate = true
    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })
    await screen.findByRole('list', { name: '대피소 목록' })

    await waitFor(() => expect(fake.createAttempts).toBe(1))
    await waitFor(() =>
      expect(document.querySelector('[data-shelter-map]')).toBeNull(),
    )
    expect(
      screen.getByRole('img', { name: '경진초등학교 위치 지도' }),
    ).toBeInTheDocument()
  })

  it('WebGL2 가 없으면 지도 코드를 쓰지 않고 지도 자리 그림을 둔다', async () => {
    stubWebGL2(false)
    renderWithProviders(routes, { initialEntries: ['/child/shelter'] })
    await screen.findByRole('list', { name: '대피소 목록' })

    expect(
      screen.getByRole('img', { name: '경진초등학교 위치 지도' }),
    ).toBeInTheDocument()
    expect(fake.maps).toHaveLength(0)
    expect(document.querySelector('[data-shelter-map]')).toBeNull()
  })
})
