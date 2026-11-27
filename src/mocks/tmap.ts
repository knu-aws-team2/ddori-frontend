import { delay, http, HttpResponse, type RequestHandler } from 'msw'
import { distanceMeters } from '@/features/shelters/distance'
import { TMAP_PEDESTRIAN_ENDPOINT } from '@/features/shelters/walking-route'

// TMAP(SK open API) 보행자 경로 목업. 개발 서버(?scenario=)와 테스트가 실제 TMAP 서버로 나가지 않게 한다.
// 응답은 실제 응답과 같은 GeoJSON FeatureCollection 모양이다(점 feature 와 LineString feature 가 번갈아 온다).

/** TMAP 이 쓰는 걸음 속도 어림(초당 약 1.1m) */
const MOCK_METERS_PER_SECOND = 1.1

type PedestrianBody = {
  startX: number
  startY: number
  endX: number
  endY: number
}

function readCoord(value: unknown, min: number, max: number): number | null {
  const n = typeof value === 'string' ? Number(value) : value
  return typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max
    ? n
    : null
}

async function readPedestrianBody(
  request: Request,
): Promise<PedestrianBody | null> {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return null
  }
  if (typeof body !== 'object' || body === null) return null
  const record = body as Record<string, unknown>
  const startX = readCoord(record.startX, -180, 180)
  const startY = readCoord(record.startY, -90, 90)
  const endX = readCoord(record.endX, -180, 180)
  const endY = readCoord(record.endY, -90, 90)
  if (startX === null || startY === null || endX === null || endY === null) {
    return null
  }
  return { startX, startY, endX, endY }
}

function meters(a: [number, number], b: [number, number]): number {
  return distanceMeters(
    { longitude: a[0], latitude: a[1] },
    { longitude: b[0], latitude: b[1] },
  )
}

/** 출발지에서 동서로 먼저 가고 남북으로 꺾는 ㄱ자 길을 만든다. */
export function mockPedestrianRoute({
  startX,
  startY,
  endX,
  endY,
}: PedestrianBody) {
  const start: [number, number] = [startX, startY]
  const turn: [number, number] = [endX, startY]
  const end: [number, number] = [endX, endY]
  const first = meters(start, turn)
  const second = meters(turn, end)
  const totalDistance = first + second
  const seconds = (m: number) => Math.round(m / MOCK_METERS_PER_SECOND)

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: start },
        properties: {
          totalDistance,
          totalTime: seconds(totalDistance),
          index: 0,
          pointIndex: 0,
          name: '',
          description: `보행자도로를 따라 ${first}m 이동`,
          direction: '',
          nearPoiName: '',
          nearPoiX: '0.0',
          nearPoiY: '0.0',
          intersectionName: '',
          facilityType: '11',
          facilityName: '',
          turnType: 200,
          pointType: 'SP',
        },
      },
      {
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: [start, turn] },
        properties: {
          index: 1,
          lineIndex: 0,
          name: '',
          description: `, ${first}m`,
          distance: first,
          time: seconds(first),
          roadType: 21,
          categoryRoadType: 0,
          facilityType: '11',
          facilityName: '',
        },
      },
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: turn },
        properties: {
          index: 2,
          pointIndex: 1,
          name: '',
          description: `우회전 후 ${second}m 이동`,
          direction: '',
          nearPoiName: '',
          nearPoiX: '0.0',
          nearPoiY: '0.0',
          intersectionName: '',
          facilityType: '11',
          facilityName: '',
          turnType: 13,
          pointType: 'GP',
        },
      },
      {
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: [turn, end] },
        properties: {
          index: 3,
          lineIndex: 1,
          name: '',
          description: `, ${second}m`,
          distance: second,
          time: seconds(second),
          roadType: 21,
          categoryRoadType: 0,
          facilityType: '11',
          facilityName: '',
        },
      },
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: end },
        properties: {
          index: 4,
          pointIndex: 2,
          name: '도착',
          description: '도착',
          direction: '',
          nearPoiName: '',
          nearPoiX: '0.0',
          nearPoiY: '0.0',
          intersectionName: '도착',
          facilityType: '',
          facilityName: '',
          turnType: 201,
          pointType: 'EP',
        },
      },
    ],
  }
}

function tmapError(status: number, code: string, message: string) {
  return HttpResponse.json(
    { error: { id: String(status), category: 'gw', code, message } },
    { status },
  )
}

/** 기본 핸들러. 키(appKey 헤더)가 없으면 401, 본문이 잘못되면 400 이다. 키 값은 검사하지 않는다. */
export const tmapHandlers: RequestHandler[] = [
  http.post(TMAP_PEDESTRIAN_ENDPOINT, async ({ request }) => {
    if (!request.headers.get('appKey')) {
      return tmapError(401, 'INVALID_API_KEY', 'Invalid appKey')
    }
    const body = await readPedestrianBody(request)
    if (!body) return tmapError(400, 'INVALID_PARAMETER', 'Invalid parameter')
    return HttpResponse.json(mockPedestrianRoute(body))
  }),
]

/** loading 시나리오용. 경로 요청이 끝나지 않는다. */
export const tmapLoadingHandlers: RequestHandler[] = [
  http.post(TMAP_PEDESTRIAN_ENDPOINT, async () => {
    await delay('infinite')
    return HttpResponse.json(null)
  }),
]

/** error 시나리오용. 경로 요청이 500 이다. */
export const tmapErrorHandlers: RequestHandler[] = [
  http.post(TMAP_PEDESTRIAN_ENDPOINT, () =>
    tmapError(500, 'INTERNAL_SERVER_ERROR', 'Internal Server Error'),
  ),
]

/** offline 시나리오용. 경로 요청이 네트워크 오류다. */
export const tmapOfflineHandlers: RequestHandler[] = [
  http.post(TMAP_PEDESTRIAN_ENDPOINT, () => HttpResponse.error()),
]
