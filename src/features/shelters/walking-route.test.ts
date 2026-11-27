import { delay, http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import {
  fetchWalkingRoute,
  parseWalkingRoute,
  roundCoord,
  shouldRetryWalkingRoute,
  TMAP_PEDESTRIAN_ENDPOINT,
  walkingRouteKeys,
  WalkingRouteError,
} from '@/features/shelters/walking-route'
import { server } from '@/mocks/node'

const FROM = { latitude: 35.8951234, longitude: 128.6083456 }
const TO = { latitude: 35.89441673, longitude: 128.606952 }

// 실제 TMAP 응답처럼 점 feature 와 LineString feature 가 번갈아 온다.
const SAMPLE = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [128.60835, 35.89512] },
      properties: { totalDistance: 245, totalTime: 182, pointType: 'SP' },
    },
    {
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [
          [128.60835, 35.89512],
          [128.6079, 35.8951],
        ],
      },
      properties: { distance: 40, time: 30 },
    },
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [128.6079, 35.8951] },
      properties: { turnType: 12, pointType: 'GP' },
    },
    {
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [
          [128.6079, 35.8951],
          [128.607, 35.8945],
        ],
      },
      properties: { distance: 205, time: 152 },
    },
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [128.607, 35.8945] },
      properties: { pointType: 'EP' },
    },
  ],
}

describe('parseWalkingRoute', () => {
  it('LineString 좌표를 순서대로 잇고 첫 feature 의 거리와 시간을 쓴다', () => {
    expect(parseWalkingRoute(SAMPLE)).toEqual({
      coordinates: [
        [128.60835, 35.89512],
        [128.6079, 35.8951],
        [128.607, 35.8945],
      ],
      distanceMeters: 245,
      durationSeconds: 182,
    })
  })

  it.each([
    ['객체가 아님', 'oops'],
    ['features 없음', { type: 'FeatureCollection' }],
    ['features 가 빔', { type: 'FeatureCollection', features: [] }],
    [
      '거리와 시간이 없음',
      {
        ...SAMPLE,
        features: [
          { ...SAMPLE.features[0], properties: {} },
          SAMPLE.features[1],
        ],
      },
    ],
    [
      'LineString 이 없음',
      { ...SAMPLE, features: [SAMPLE.features[0], SAMPLE.features[2]] },
    ],
    [
      '좌표가 숫자가 아님',
      {
        ...SAMPLE,
        features: [
          SAMPLE.features[0],
          {
            type: 'Feature',
            geometry: { type: 'LineString', coordinates: [['a', 'b'], [1]] },
            properties: {},
          },
        ],
      },
    ],
    ['geometry 없음', { ...SAMPLE, features: [SAMPLE.features[0], {}] }],
  ])('%s 이면 invalid 오류다', (_label, body) => {
    expect(() => parseWalkingRoute(body)).toThrow(WalkingRouteError)
    try {
      parseWalkingRoute(body)
    } catch (error) {
      expect((error as WalkingRouteError).kind).toBe('invalid')
    }
  })
})

describe('fetchWalkingRoute', () => {
  it('공식 형식대로 POST 하고 키는 헤더에만, 좌표는 본문에만 담는다', async () => {
    let seen: { url: string; key: string | null; body: unknown } | null = null
    server.use(
      http.post(TMAP_PEDESTRIAN_ENDPOINT, async ({ request }) => {
        seen = {
          url: request.url,
          key: request.headers.get('appKey'),
          body: await request.json(),
        }
        return HttpResponse.json(SAMPLE)
      }),
    )

    const route = await fetchWalkingRoute({
      from: FROM,
      to: TO,
      destinationName: '산격초등학교',
      appKey: 'test-key',
    })

    expect(route.distanceMeters).toBe(245)
    expect(seen).not.toBeNull()
    const { url, key, body } = seen!
    expect(url).toBe(
      'https://apis.openapi.sk.com/tmap/routes/pedestrian?version=1&format=json',
    )
    expect(url).not.toContain('35.895')
    expect(key).toBe('test-key')
    expect(body).toEqual({
      startX: '128.60835',
      startY: '35.89512',
      endX: '128.60695',
      endY: '35.89442',
      startName: encodeURIComponent('내 위치'),
      endName: encodeURIComponent('산격초등학교'),
      reqCoordType: 'WGS84GEO',
      resCoordType: 'WGS84GEO',
    })
  })

  it('HTTP 오류와 잘못된 응답을 WalkingRouteError 로 알리고 글에 키를 넣지 않는다', async () => {
    server.use(
      http.post(TMAP_PEDESTRIAN_ENDPOINT, () =>
        HttpResponse.json({ error: {} }, { status: 403 }),
      ),
    )
    const failed = fetchWalkingRoute({
      from: FROM,
      to: TO,
      destinationName: '산격초등학교',
      appKey: 'secret-key',
    })
    await expect(failed).rejects.toMatchObject({ kind: 'http', status: 403 })
    await failed.catch((error: Error) => {
      expect(error.message).not.toContain('secret-key')
    })

    server.use(
      http.post(TMAP_PEDESTRIAN_ENDPOINT, () =>
        HttpResponse.json({ features: 'nope' }),
      ),
    )
    await expect(
      fetchWalkingRoute({
        from: FROM,
        to: TO,
        destinationName: '',
        appKey: 'k',
      }),
    ).rejects.toMatchObject({ kind: 'invalid' })

    server.use(http.post(TMAP_PEDESTRIAN_ENDPOINT, () => HttpResponse.error()))
    await expect(
      fetchWalkingRoute({
        from: FROM,
        to: TO,
        destinationName: '',
        appKey: 'k',
      }),
    ).rejects.toMatchObject({ kind: 'network' })
  })

  it('정해진 시간 안에 답이 없으면 끊고 network 오류로 알린다', async () => {
    server.use(
      http.post(TMAP_PEDESTRIAN_ENDPOINT, async () => {
        await delay('infinite')
        return HttpResponse.json({})
      }),
    )
    await expect(
      fetchWalkingRoute({
        from: FROM,
        to: TO,
        destinationName: '',
        appKey: 'k',
        timeoutMs: 20,
      }),
    ).rejects.toMatchObject({ kind: 'network' })
  })

  it('밖에서 취소하면 WalkingRouteError 로 바꾸지 않고 취소 오류를 그대로 던진다', async () => {
    server.use(
      http.post(TMAP_PEDESTRIAN_ENDPOINT, async () => {
        await delay('infinite')
        return HttpResponse.json({})
      }),
    )
    const controller = new AbortController()
    const pending = fetchWalkingRoute({
      from: FROM,
      to: TO,
      destinationName: '',
      appKey: 'k',
      signal: controller.signal,
    })
    controller.abort()
    await expect(pending).rejects.not.toBeInstanceOf(WalkingRouteError)
  })

  it('MSW 기본 핸들러는 실제 응답 모양의 GeoJSON 을 돌려준다', async () => {
    const route = await fetchWalkingRoute({
      from: FROM,
      to: TO,
      destinationName: '산격초등학교',
      appKey: 'k',
    })
    expect(route.coordinates[0]).toEqual([128.60835, 35.89512])
    expect(route.coordinates.at(-1)).toEqual([128.60695, 35.89442])
    expect(route.distanceMeters).toBeGreaterThan(0)
    expect(route.durationSeconds).toBeGreaterThan(0)
  })
})

describe('walkingRouteKeys', () => {
  it('좌표를 소수 5자리로 반올림해 키를 만든다', () => {
    expect(roundCoord(35.8951234)).toBe(35.89512)
    expect(walkingRouteKeys.between(FROM, TO)).toEqual([
      'walking-route',
      35.89512,
      128.60835,
      35.89442,
      128.60695,
    ])
    expect(
      walkingRouteKeys.between(
        { latitude: 35.895121, longitude: 128.608349 },
        TO,
      ),
    ).toEqual(walkingRouteKeys.between(FROM, TO))
  })
})

describe('shouldRetryWalkingRoute', () => {
  it('네트워크 오류와 5xx 만 한 번 다시 부르고, 다시 불러도 같은 오류는 바로 직선 안내로 넘긴다', () => {
    expect(shouldRetryWalkingRoute(0, new WalkingRouteError('network'))).toBe(
      true,
    )
    expect(shouldRetryWalkingRoute(0, new WalkingRouteError('http', 503))).toBe(
      true,
    )
    expect(shouldRetryWalkingRoute(1, new WalkingRouteError('network'))).toBe(
      false,
    )
    expect(shouldRetryWalkingRoute(0, new WalkingRouteError('http', 401))).toBe(
      false,
    )
    expect(shouldRetryWalkingRoute(0, new WalkingRouteError('http', 400))).toBe(
      false,
    )
    expect(shouldRetryWalkingRoute(0, new WalkingRouteError('invalid'))).toBe(
      false,
    )
    expect(shouldRetryWalkingRoute(0, new Error('other'))).toBe(false)
  })
})
