import { act, screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/routes'
import { server } from '@/mocks/node'
import { sseResponse, type SseSink } from '@/mocks/sse'
import { guardianToken } from '@/mocks/token'
import { clearAccessToken, setAccessToken } from '@/shared/api/access-token'
import type { components } from '@/shared/api/schema'
import { renderWithProviders } from '@/shared/test/render-with-providers'

type GuardianAlertResponse = components['schemas']['GuardianAlertResponse']

// jsdom 에는 WebGL 이 없어 maplibre-gl 을 흉내 낸다. 실제 타일 서버에는 요청하지 않는다.
const fake = vi.hoisted(() => {
  type Handler = (event?: unknown) => void
  type LngLat = [number, number]

  class FakeMap {
    options: {
      container: HTMLElement
      style: unknown
      center?: LngLat
      zoom?: number
    } & Record<string, unknown>
    handlers = new Map<string, Handler[]>()
    easeTo = vi.fn()
    remove = vi.fn()
    touchZoomRotate = { disableRotation: vi.fn() }
    keyboard = { disableRotation: vi.fn() }
    sources = new Map<
      string,
      { data: unknown; setData: (data: unknown) => void }
    >()
    layers: Array<{ id: string; source: string } & Record<string, unknown>> = []
    addSource = vi.fn((id: string, spec: { data: unknown }) => {
      const source = {
        data: spec.data,
        setData(data: unknown) {
          source.data = data
        },
      }
      this.sources.set(id, source)
      return this
    })
    getSource = vi.fn((id: string) => this.sources.get(id))
    addLayer = vi.fn((layer: FakeMap['layers'][number]) => {
      this.layers.push(layer)
      return this
    })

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

  const state = {
    maps: [] as FakeMap[],
    markers: [] as FakeMarker[],
    throwOnCreate: false,
    createAttempts: 0,
    FakeMap,
    FakeMarker,
  }
  return state
})

vi.mock('maplibre-gl', () => ({
  Map: fake.FakeMap,
  Marker: fake.FakeMarker,
  setWorkerUrl: vi.fn(),
}))

function stubWebGL2(available = true) {
  vi.stubGlobal('WebGL2RenderingContext', class {})
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    available ? ({} as RenderingContext) : null,
  )
}

function controlledStream() {
  const sinks: SseSink[] = []
  server.use(
    http.get('/api/guardians/me/events', ({ request }) =>
      sseResponse(request, (sink) => {
        sinks.push(sink)
      }),
    ),
  )
  return async () => {
    await waitFor(() => expect(sinks.length).toBeGreaterThan(0))
    return sinks[0]!
  }
}

async function renderReadyHelpMap() {
  renderWithProviders(routes, { initialEntries: ['/guardian'] })
  await screen.findByRole('heading', { level: 2, name: '김아이 도와줘요!' })
  await waitFor(() => expect(fake.maps).toHaveLength(1))
  const map = fake.maps[0]!
  const locationCard = screen.getByRole('region', { name: '김아이 위치' })
  // 지도를 그리기 전까지는 지도 자리 그림이 보인다.
  expect(
    locationCard.querySelector('[data-map-placeholder]'),
  ).toBeInTheDocument()

  act(() => {
    map.fire('load')
    map.fire('idle')
  })

  const mapRegion = within(locationCard).getByRole('region', {
    name: '김아이 위치 지도',
  })
  return { map, locationCard, mapRegion }
}

beforeEach(() => {
  setAccessToken(guardianToken())
  fake.maps.length = 0
  fake.markers.length = 0
  fake.throwOnCreate = false
  fake.createAttempts = 0
})

afterEach(() => {
  clearAccessToken()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('P-04 보호자 긴급 아이 위치 실제 지도', () => {
  it('지도를 그리면 자리 그림을 치우고 아이 좌표에 핀과 오차 원을 보여 준다', async () => {
    stubWebGL2()
    document.documentElement.style.setProperty(
      '--color-danger',
      'rgb(255, 90, 106)',
    )
    const { map, locationCard, mapRegion } = await renderReadyHelpMap()

    expect(locationCard.querySelector('[data-map-placeholder]')).toBeNull()
    expect(map.options.center).toEqual([128.5828, 35.8858])
    expect(map.options.zoom).toBe(16)
    expect(
      within(mapRegion).getByRole('img', { name: '김아이 위치 핀' }),
    ).toBeVisible()
    expect(fake.markers.filter((m) => !m.removed)).toHaveLength(1)
    expect(fake.markers[0]?.lngLat).toEqual([128.5828, 35.8858])

    // 오차(25m) 반경 원 소스와 레이어가 올라간다.
    const accuracyData = map.sources.get('help-accuracy')?.data as {
      features: Array<{ geometry: { type: string } }>
    }
    expect(accuracyData.features).toHaveLength(1)
    expect(accuracyData.features[0]?.geometry.type).toBe('Polygon')
    const layers = Object.fromEntries(map.layers.map((l) => [l.id, l]))
    expect(layers['help-accuracy-fill']).toMatchObject({
      type: 'fill',
      paint: { 'fill-color': 'rgb(255, 90, 106)' },
    })
    expect(layers['help-accuracy-outline']).toMatchObject({
      type: 'line',
      paint: { 'line-color': 'rgb(255, 90, 106)' },
    })

    // 아이 좌표는 URL, localStorage, 지도 컨테이너 속성에 남기지 않는다.
    expect(window.location.href).not.toContain('35.8858')
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i) ?? ''
      expect(localStorage.getItem(key)).not.toContain('35.8858')
    }
    const mapBox = locationCard.querySelector('[data-help-location-map]')
    expect(mapBox?.outerHTML).not.toContain('35.8858')
    document.documentElement.style.removeProperty('--color-danger')
  })

  it('기본 지도는 오픈스트리트맵 래스터 타일이고 출처를 보여 준다', async () => {
    stubWebGL2()
    const { map } = await renderReadyHelpMap()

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
    const { map } = await renderReadyHelpMap()

    expect(map.options.style).toBe(
      'https://maps.example.test/styles/Standard/descriptor?key=test',
    )
  })

  it('오차 값이 없으면 오차 원은 비워 두고 아이 핀만 보여 준다', async () => {
    stubWebGL2()
    const alerts: GuardianAlertResponse[] = [
      {
        id: 5,
        disasterType: '지진',
        emergencyStep: '긴급재난',
        issuedAt: new Date().toISOString(),
        originalMessage: '[행정안전부] 지진',
        children: [
          {
            childId: 10,
            childName: '김아이',
            remindCount: 0,
            noResponseSince: null as unknown as undefined,
            reply: {
              alertId: 5,
              status: 'HELP',
              location: { latitude: 35.8858, longitude: 128.5828 },
              respondedAt: new Date().toISOString(),
            },
          },
        ],
      },
    ]
    server.use(
      http.get('/api/guardians/me/alerts', () => HttpResponse.json(alerts)),
    )

    const { map } = await renderReadyHelpMap()
    const accuracyData = map.sources.get('help-accuracy')?.data as {
      features: unknown[]
    }
    expect(accuracyData.features).toEqual([])
    expect(fake.markers[0]?.lngLat).toEqual([128.5828, 35.8858])
  })

  it('SSE 로 아이 위치가 바뀌면 지도를 새로 만들지 않고 핀과 중심을 부드럽게 옮긴다', async () => {
    stubWebGL2()
    const sinkOf = controlledStream()
    renderWithProviders(routes, { initialEntries: ['/guardian'] })
    const sink = await sinkOf()
    sink.send('connected', {})
    await screen.findByRole('heading', { level: 2, name: '김아이 도와줘요!' })
    await waitFor(() => expect(fake.maps).toHaveLength(1))
    const map = fake.maps[0]!
    act(() => {
      map.fire('load')
      map.fire('idle')
    })

    sink.send('reply-changed', {
      alertId: 5,
      childId: 10,
      status: 'HELP',
      location: {
        latitude: 35.8901,
        longitude: 128.6012,
        accuracyMeters: 120,
      },
      respondedAt: new Date(Date.now() + 5_000).toISOString(),
      statusChanged: false,
    })

    await waitFor(() =>
      expect(fake.markers[0]?.lngLat).toEqual([128.6012, 35.8901]),
    )
    expect(fake.maps).toHaveLength(1)
    expect(map.easeTo).toHaveBeenCalledWith(
      expect.objectContaining({
        center: [128.6012, 35.8901],
        zoom: 15,
      }),
    )
  })

  it('WebGL2 가 없으면 지도 코드를 쓰지 않고 지도 자리 그림을 둔다', async () => {
    stubWebGL2(false)
    renderWithProviders(routes, { initialEntries: ['/guardian'] })
    await screen.findByRole('heading', { level: 2, name: '김아이 도와줘요!' })
    const locationCard = screen.getByRole('region', { name: '김아이 위치' })

    expect(
      locationCard.querySelector('[data-map-placeholder]'),
    ).toBeInTheDocument()
    expect(fake.maps).toHaveLength(0)
    expect(locationCard.querySelector('[data-help-location-map]')).toBeNull()
  })

  it('지도를 만들다 오류가 나면 지도 자리 그림을 둔다', async () => {
    stubWebGL2()
    fake.throwOnCreate = true
    renderWithProviders(routes, { initialEntries: ['/guardian'] })
    await screen.findByRole('heading', { level: 2, name: '김아이 도와줘요!' })

    await waitFor(() => expect(fake.createAttempts).toBe(1))
    await waitFor(() =>
      expect(document.querySelector('[data-help-location-map]')).toBeNull(),
    )
    expect(
      screen
        .getByRole('region', { name: '김아이 위치' })
        .querySelector('[data-map-placeholder]'),
    ).toBeInTheDocument()
  })

  it('첫 화면 전에 지도 오류가 나면 지도 자리 그림으로 돌아간다', async () => {
    stubWebGL2()
    renderWithProviders(routes, { initialEntries: ['/guardian'] })
    await screen.findByRole('heading', { level: 2, name: '김아이 도와줘요!' })
    await waitFor(() => expect(fake.maps).toHaveLength(1))
    const map = fake.maps[0]!

    act(() => map.fire('error', { error: new Error('style failed') }))

    const locationCard = screen.getByRole('region', { name: '김아이 위치' })
    expect(
      locationCard.querySelector('[data-map-placeholder]'),
    ).toBeInTheDocument()
    expect(locationCard.querySelector('[data-help-location-map]')).toBeNull()
    expect(map.remove).toHaveBeenCalled()
  })

  it('첫 화면 전에 타일 몇 장만 실패하면 지도를 그대로 보여 준다', async () => {
    stubWebGL2()
    renderWithProviders(routes, { initialEntries: ['/guardian'] })
    await screen.findByRole('heading', { level: 2, name: '김아이 도와줘요!' })
    await waitFor(() => expect(fake.maps).toHaveLength(1))
    const map = fake.maps[0]!

    act(() => {
      map.fire('load')
      map.fire('error', { error: new Error('429'), sourceId: 'osm', tile: {} })
      map.fire('data', { dataType: 'source', sourceId: 'osm', tile: {} })
      map.fire('idle')
    })

    const locationCard = screen.getByRole('region', { name: '김아이 위치' })
    expect(
      within(locationCard).getByRole('region', { name: '김아이 위치 지도' }),
    ).toBeInTheDocument()
    expect(locationCard.querySelector('[data-map-placeholder]')).toBeNull()
    expect(map.remove).not.toHaveBeenCalled()
  })

  it.each([true, false])(
    '배경 타일을 못 받으면 오차 원이 로드되어도 자리 그림을 유지한다 (타일 오류 이벤트 %s)',
    async (emitError) => {
      stubWebGL2()
      renderWithProviders(routes, { initialEntries: ['/guardian'] })
      await screen.findByRole('heading', { level: 2, name: '김아이 도와줘요!' })
      await waitFor(() => expect(fake.maps).toHaveLength(1))
      const map = fake.maps[0]!

      act(() => {
        map.fire('load')
        map.fire('dataloading', {
          dataType: 'source',
          sourceId: 'osm',
          tile: {},
        })
        if (emitError)
          map.fire('error', {
            error: new Error('blocked'),
            sourceId: 'osm',
            tile: {},
          })
        map.fire('data', {
          dataType: 'source',
          sourceId: 'help-accuracy',
          tile: {},
        })
        map.fire('idle')
      })

      expect(
        screen
          .getByRole('region', { name: '김아이 위치' })
          .querySelector('[data-map-placeholder]'),
      ).toBeInTheDocument()
      expect(map.remove).toHaveBeenCalled()
    },
  )

  it('WebGL 이 끊기면 지도 자리 그림으로 돌아간다', async () => {
    stubWebGL2()
    const { map, locationCard } = await renderReadyHelpMap()

    act(() => map.fire('webglcontextlost'))

    expect(
      locationCard.querySelector('[data-map-placeholder]'),
    ).toBeInTheDocument()
    expect(map.remove).toHaveBeenCalled()
  })
})
