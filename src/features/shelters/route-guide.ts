import type { Shelter } from '@/entities/shelter/api'
import {
  type Coords,
  distanceMeters,
  formatDistanceWalk,
  formatMeters,
} from '@/features/shelters/distance'
import {
  type LngLat,
  useWalkingRoute,
  type WalkingRoute,
} from '@/features/shelters/walking-route'

/** 직선 대체 안내에서 쓰는 어림 걸음 속도(분당 67m) */
const STRAIGHT_METERS_PER_MINUTE = 67
const STRAIGHT_ROUND_METERS = 10
const DIRECTIONS = ['북', '북동', '동', '남동', '남', '남서', '서', '북서']

/** 지도에 그릴 선. route 는 TMAP 길, straight 는 내 위치와 대피소를 잇는 점선 직선이다. */
export type RouteLine = {
  kind: 'route' | 'straight'
  coordinates: LngLat[]
}

export type RouteGuide =
  /** 고른 대피소에 좌표가 없어 안내할 수 없다 */
  | { kind: 'none' }
  /** 내 위치가 없다. 선을 그리지 않는다 */
  | { kind: 'need-location' }
  | { kind: 'loading' }
  | { kind: 'route'; route: WalkingRoute }
  | { kind: 'straight'; meters: number; direction: string }

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180
}

/** from 에서 to 를 바라보는 방향(북 0도, 시계 방향)을 8방향 글자로 바꾼다. */
export function compassDirection(from: Coords, to: Coords): string {
  const lat1 = toRadians(from.latitude)
  const lat2 = toRadians(to.latitude)
  const dLng = toRadians(to.longitude - from.longitude)
  const y = Math.sin(dLng) * Math.cos(lat2)
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng)
  const degrees = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
  return DIRECTIONS[Math.round(degrees / 45) % DIRECTIONS.length]
}

/** TMAP 이 알려 준 걷는 시간(분). 최소 1분이다. */
export function routeMinutes(route: WalkingRoute): number {
  return Math.max(1, Math.round(route.durationSeconds / 60))
}

/** 경로 안내 글. 예: "걸어서 7분, 480m", "걸어서 20분, 1.5km" */
export function formatRouteGuide(route: WalkingRoute): string {
  return `걸어서 ${routeMinutes(route)}분, ${formatMeters(route.distanceMeters)}`
}

/** 길을 받은 대피소 카드 글. 카드와 안내 글이 같은 숫자를 보여 주게 한다. 예: "1.5km, 도보 20분" */
export function formatRouteDetail(route: WalkingRoute): string {
  return formatDistanceWalk(route.distanceMeters, routeMinutes(route))
}

/** 직선 대체 안내 글. 예: "북동쪽으로 약 350m, 걸어서 약 5분" */
export function formatStraightGuide(meters: number, direction: string): string {
  const rounded =
    Math.round(meters / STRAIGHT_ROUND_METERS) * STRAIGHT_ROUND_METERS
  const minutes = Math.max(1, Math.round(meters / STRAIGHT_METERS_PER_MINUTE))
  return `${direction}쪽으로 약 ${formatMeters(rounded)}, 걸어서 약 ${minutes}분`
}

function shelterCoords(shelter: Shelter | null): Coords | null {
  if (!shelter) return null
  const { latitude, longitude } = shelter
  if (
    typeof latitude !== 'number' ||
    !Number.isFinite(latitude) ||
    typeof longitude !== 'number' ||
    !Number.isFinite(longitude)
  ) {
    return null
  }
  return { latitude, longitude }
}

function lngLat(coords: Coords): LngLat {
  return [coords.longitude, coords.latitude]
}

/**
 * 고른 대피소까지 가는 길 안내와 지도에 그릴 선을 정한다.
 * 내 위치가 있고 키가 있으면 TMAP 보행자 경로를 부른다. 키가 없거나 실패하면 직선으로 대신한다.
 * 내 위치가 없으면 부르지 않고 선도 그리지 않는다.
 */
export function useShelterRoute({
  userCoords,
  shelter,
  appKey,
}: {
  userCoords: Coords | null
  shelter: Shelter | null
  appKey: string | null
}): { guide: RouteGuide; line: RouteLine | null } {
  const target = shelterCoords(shelter)
  const query = useWalkingRoute({
    from: userCoords,
    to: target,
    destinationName: shelter?.name ?? '',
    appKey,
  })

  if (!target) return { guide: { kind: 'none' }, line: null }
  if (!userCoords) return { guide: { kind: 'need-location' }, line: null }

  if (appKey && query.data) {
    return {
      guide: { kind: 'route', route: query.data },
      line: { kind: 'route', coordinates: query.data.coordinates },
    }
  }
  if (appKey && !query.isError) {
    return { guide: { kind: 'loading' }, line: null }
  }

  return {
    guide: {
      kind: 'straight',
      meters: distanceMeters(userCoords, target),
      direction: compassDirection(userCoords, target),
    },
    line: {
      kind: 'straight',
      coordinates: [lngLat(userCoords), lngLat(target)],
    },
  }
}
