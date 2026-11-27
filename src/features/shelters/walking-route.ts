import { skipToken, useQuery } from '@tanstack/react-query'
import type { Coords } from '@/features/shelters/distance'

/**
 * TMAP(SK open API) 보행자 경로.
 * 백엔드 API 가 아니라 외부 서비스라 src/shared/api 의 클라이언트를 쓰지 않고 여기서 fetch 로 부른다.
 *
 * 개인정보: 요청 본문에 아이의 현재 위치(출발지 좌표)가 들어가 TMAP(SK) 서버로 간다.
 * 그래서 아이가 "내 위치로 찾기"를 눌러 위치를 얻은 뒤에만 부른다(위치 권한을 미리 묻지 않는다).
 * 좌표는 요청 본문에만 담는다. URL(쿼리 문자열), 로그, 저장소에는 남기지 않는다.
 * 앱 키도 헤더에만 담고 로그나 오류 글에 넣지 않는다.
 */
export const TMAP_PEDESTRIAN_ENDPOINT =
  'https://apis.openapi.sk.com/tmap/routes/pedestrian'
const TMAP_PEDESTRIAN_URL = `${TMAP_PEDESTRIAN_ENDPOINT}?version=1&format=json`
const START_NAME = '내 위치'
const FALLBACK_END_NAME = '대피소'
const COORD_DECIMALS = 5

/** 경도, 위도 순서(GeoJSON 과 MapLibre 가 쓰는 순서) */
export type LngLat = [number, number]

export type WalkingRoute = {
  /** 출발지에서 대피소까지 이은 길 좌표 */
  coordinates: LngLat[]
  distanceMeters: number
  durationSeconds: number
}

export type WalkingRouteErrorKind = 'network' | 'http' | 'invalid'

export class WalkingRouteError extends Error {
  readonly kind: WalkingRouteErrorKind
  readonly status: number | null

  constructor(kind: WalkingRouteErrorKind, status: number | null = null) {
    // 글에는 키, 좌표, 응답 본문을 넣지 않는다.
    super(`walking route ${kind}${status === null ? '' : ` ${status}`}`)
    this.name = 'WalkingRouteError'
    this.kind = kind
    this.status = status
  }
}

/** 설정값 VITE_TMAP_APP_KEY. 없거나 비어 있으면 null 이고, 그때는 경로를 부르지 않는다. */
export function tmapAppKey(): string | null {
  const key: unknown = import.meta.env.VITE_TMAP_APP_KEY
  if (typeof key !== 'string') return null
  const trimmed = key.trim()
  return trimmed === '' ? null : trimmed
}

/** 좌표를 소수 5자리(약 1m)로 반올림한다. 같은 자리면 같은 queryKey, 같은 요청이 된다. */
export function roundCoord(value: number): number {
  const factor = 10 ** COORD_DECIMALS
  return Math.round(value * factor) / factor
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function toLngLat(value: unknown): LngLat | null {
  if (!Array.isArray(value) || value.length < 2) return null
  const [lng, lat] = value as unknown[]
  if (
    typeof lng !== 'number' ||
    !Number.isFinite(lng) ||
    lng < -180 ||
    lng > 180 ||
    typeof lat !== 'number' ||
    !Number.isFinite(lat) ||
    lat < -90 ||
    lat > 90
  ) {
    return null
  }
  return [lng, lat]
}

/**
 * TMAP 응답(GeoJSON FeatureCollection)을 검사해 경로로 바꾼다. 모양이 다르면 WalkingRouteError('invalid').
 * geometry.type 이 LineString 인 feature 의 좌표를 순서대로 잇고(겹치는 이음점은 한 번만),
 * 첫 feature 의 properties.totalDistance(m), totalTime(초)을 거리와 시간으로 쓴다.
 */
export function parseWalkingRoute(body: unknown): WalkingRoute {
  const invalid = () => new WalkingRouteError('invalid')
  if (!isRecord(body) || !Array.isArray(body.features)) throw invalid()
  const features: unknown[] = body.features
  if (features.length === 0) throw invalid()

  const first = features[0]
  const props = isRecord(first) ? first.properties : undefined
  if (!isRecord(props)) throw invalid()
  const { totalDistance, totalTime } = props
  if (!isNonNegativeNumber(totalDistance) || !isNonNegativeNumber(totalTime)) {
    throw invalid()
  }

  const coordinates: LngLat[] = []
  for (const feature of features) {
    if (!isRecord(feature) || !isRecord(feature.geometry)) throw invalid()
    const { type, coordinates: raw } = feature.geometry
    if (type !== 'LineString') continue
    if (!Array.isArray(raw)) throw invalid()
    for (const item of raw as unknown[]) {
      const point = toLngLat(item)
      if (!point) throw invalid()
      const last = coordinates[coordinates.length - 1]
      if (last && last[0] === point[0] && last[1] === point[1]) continue
      coordinates.push(point)
    }
  }
  if (coordinates.length < 2) throw invalid()

  return {
    coordinates,
    distanceMeters: totalDistance,
    durationSeconds: totalTime,
  }
}

export type WalkingRouteRequest = {
  from: Coords
  to: Coords
  /** 대피소 이름(도착지 이름) */
  destinationName: string
  appKey: string
  signal?: AbortSignal
  /** 이 시간 안에 답이 없으면 끊는다. 기본 WALKING_ROUTE_TIMEOUT_MS */
  timeoutMs?: number
}

/**
 * 약한 모바일망에서 TMAP 이 답하지 않아도 "길을 찾고 있어요"에 머물지 않고 직선 안내로 넘어가게 하는 한도.
 * 다시 부르기까지 해도 아이가 기다리는 시간이 10초 남짓이 되게 잡는다.
 */
export const WALKING_ROUTE_TIMEOUT_MS = 5_000

/**
 * TMAP 보행자 경로를 한 번 부른다. 키는 인자로 받는다(테스트에서 바꿔 넣는다).
 * 좌표는 소수 5자리로 반올림해 보낸다. 이름은 공식 문서대로 UTF-8 URL 인코딩해 보낸다.
 * timeoutMs 안에 답(본문까지)이 없으면 끊고 WalkingRouteError('network') 로 알린다.
 * 밖에서 넘긴 signal 로 취소된 것은 그대로 던진다(TanStack Query 가 취소로 다룬다).
 */
export async function fetchWalkingRoute({
  from,
  to,
  destinationName,
  appKey,
  signal,
  timeoutMs = WALKING_ROUTE_TIMEOUT_MS,
}: WalkingRouteRequest): Promise<WalkingRoute> {
  // AbortSignal.any 는 iOS 17.4 전 Safari 에 없어서 직접 묶는다.
  const controller = new AbortController()
  const abortFromOutside = () => controller.abort(signal?.reason)
  if (signal?.aborted) abortFromOutside()
  signal?.addEventListener('abort', abortFromOutside, { once: true })
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  try {
    return await requestWalkingRoute({
      from,
      to,
      destinationName,
      appKey,
      signal: controller.signal,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    if (timedOut) throw new WalkingRouteError('network')
    throw error
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abortFromOutside)
  }
}

async function requestWalkingRoute({
  from,
  to,
  destinationName,
  appKey,
  signal,
}: Omit<WalkingRouteRequest, 'timeoutMs'>): Promise<WalkingRoute> {
  const body = {
    startX: String(roundCoord(from.longitude)),
    startY: String(roundCoord(from.latitude)),
    endX: String(roundCoord(to.longitude)),
    endY: String(roundCoord(to.latitude)),
    startName: encodeURIComponent(START_NAME),
    endName: encodeURIComponent(destinationName.trim() || FALLBACK_END_NAME),
    reqCoordType: 'WGS84GEO',
    resCoordType: 'WGS84GEO',
  }

  let response: Response
  try {
    response = await fetch(TMAP_PEDESTRIAN_URL, {
      method: 'POST',
      headers: {
        appKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new WalkingRouteError('network')
  }
  if (!response.ok) throw new WalkingRouteError('http', response.status)

  let json: unknown
  try {
    json = await response.json()
  } catch (error) {
    // 본문을 받다가 끊긴 것은 응답 모양 문제가 아니다. 위(fetchWalkingRoute)에서 취소나 시간 초과로 바꾼다.
    if (signal?.aborted) throw error
    throw new WalkingRouteError('invalid')
  }
  return parseWalkingRoute(json)
}

/**
 * 한 번만 다시 부르되, 다시 불러도 결과가 같은 오류(잘못된 키 401, 잘못된 요청 400, 응답 모양)는 다시 부르지 않는다.
 * 그만큼 아이 위치를 한 번 덜 보내고 직선 안내가 빨리 나온다.
 */
export function shouldRetryWalkingRoute(
  failureCount: number,
  error: unknown,
): boolean {
  if (failureCount >= 1) return false
  if (!(error instanceof WalkingRouteError)) return false
  if (error.kind === 'network') return true
  return error.kind === 'http' && error.status !== null && error.status >= 500
}

export const walkingRouteKeys = {
  all: ['walking-route'] as const,
  between: (from: Coords, to: Coords) =>
    [
      ...walkingRouteKeys.all,
      roundCoord(from.latitude),
      roundCoord(from.longitude),
      roundCoord(to.latitude),
      roundCoord(to.longitude),
    ] as const,
}

export type UseWalkingRouteParams = {
  from: Coords | null
  to: Coords | null
  destinationName: string
  appKey: string | null
}

/**
 * 내 위치(from)와 고른 대피소(to)가 있고 키가 있을 때만 TMAP 보행자 경로를 부른다.
 * 대피소를 바꾸면 queryKey 가 바뀌어 새로 부른다. 네트워크 오류와 5xx 만 한 번 다시 부른다.
 */
export function useWalkingRoute({
  from,
  to,
  destinationName,
  appKey,
}: UseWalkingRouteParams) {
  const origin = from ?? { latitude: 0, longitude: 0 }
  const target = to ?? { latitude: 0, longitude: 0 }
  return useQuery({
    queryKey: walkingRouteKeys.between(origin, target),
    queryFn:
      from && to && appKey
        ? ({ signal }) =>
            fetchWalkingRoute({ from, to, destinationName, appKey, signal })
        : skipToken,
    retry: shouldRetryWalkingRoute,
    // 길은 바뀌지 않는다. 창을 다시 볼 때마다 위치를 또 보내지 않게 한 번 받은 값을 계속 쓴다.
    staleTime: Infinity,
    // 오프라인이면 기다리지 않고 바로 실패해 직선 안내를 보여 준다.
    networkMode: 'always',
  })
}
