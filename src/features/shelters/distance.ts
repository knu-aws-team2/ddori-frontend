import type { Shelter } from '@/entities/shelter/api'

export type Coords = {
  latitude: number
  longitude: number
}

export type ShelterWithDistance = {
  shelter: Shelter
  /** 기기 위치가 있을 때만 계산한다. 없으면 null */
  distanceMeters: number | null
}

const EARTH_RADIUS_METERS = 6_371_000
/** 초등학생 기준 걸음 속도(약 시속 4.2km, 분속 70m) */
const WALKING_METERS_PER_MINUTE = 70
const PIN_MIN_PERCENT = 18
const PIN_MAX_PERCENT = 82
const CENTER_PIN = { x: 50, y: 50 }

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180
}

function hasValidCoords(
  shelter: Shelter,
): shelter is Shelter & { latitude: number; longitude: number } {
  return (
    typeof shelter.latitude === 'number' &&
    Number.isFinite(shelter.latitude) &&
    typeof shelter.longitude === 'number' &&
    Number.isFinite(shelter.longitude)
  )
}

/** 두 위경도 사이의 직선 거리를 미터 단위로 구한다(Haversine). */
export function distanceMeters(from: Coords, to: Coords): number {
  const dLat = toRadians(to.latitude - from.latitude)
  const dLng = toRadians(to.longitude - from.longitude)
  const lat1 = toRadians(from.latitude)
  const lat2 = toRadians(to.latitude)

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(EARTH_RADIUS_METERS * c)
}

/** 미터 거리를 걸어가는 시간(분)으로 어림한다. 최소 1분이다. */
export function walkingMinutes(meters: number): number {
  return Math.max(1, Math.round(meters / WALKING_METERS_PER_MINUTE))
}

/** 거리 글. 1000m 아래는 "747m", 그 위는 "1.5km" 다. 카드와 가는 길 안내가 같은 모양을 쓴다. */
export function formatMeters(meters: number): string {
  const rounded = Math.max(0, Math.round(meters))
  if (rounded < 1000) return `${rounded}m`
  return `${(rounded / 1000).toFixed(1)}km`
}

/**
 * 거리와 도보 시간을 아이가 읽기 쉬운 문구로 바꾼다.
 * 중간점(·)을 쓰지 않는 팀 규칙에 따라 쉼표로 구분한다.
 * 시간을 넘기지 않으면 직선 거리로 어림한다.
 */
export function formatDistanceWalk(meters: number, minutes?: number): string {
  const walk = minutes ?? walkingMinutes(Math.max(0, Math.round(meters)))
  return `${formatMeters(meters)}, 도보 ${walk}분`
}

/**
 * 카드 보조 설명 문구.
 * 내 위치가 있으면 거리와 도보 시간을, 없으면 유형과 주소를 보여 준다.
 */
export function formatShelterDetail(
  shelter: Shelter,
  meters: number | null,
): string {
  if (meters !== null) {
    return formatDistanceWalk(meters)
  }
  return formatShelterPlace(shelter)
}

/** 카드에 한 줄로 보여 줄 대피소 종류와 주소. */
export function formatShelterPlace(shelter: Shelter): string {
  return [shelter.type, shelter.address].filter(Boolean).join(', ')
}

/**
 * 내 위치가 있으면 기기 안에서 거리를 계산해 가까운 순으로 정렬한다.
 * 위치가 없으면 서버가 내려준 이름 순서를 그대로 둔다.
 */
export function sortSheltersByDistance(
  shelters: readonly Shelter[],
  origin: Coords | null,
): ShelterWithDistance[] {
  if (!origin) {
    return shelters.map((shelter) => ({ shelter, distanceMeters: null }))
  }

  return shelters
    .map((shelter) => ({
      shelter,
      distanceMeters: hasValidCoords(shelter)
        ? distanceMeters(origin, {
            latitude: shelter.latitude,
            longitude: shelter.longitude,
          })
        : null,
    }))
    .sort((a, b) => {
      if (a.distanceMeters === null && b.distanceMeters === null) return 0
      if (a.distanceMeters === null) return 1
      if (b.distanceMeters === null) return -1
      if (a.distanceMeters !== b.distanceMeters) {
        return a.distanceMeters - b.distanceMeters
      }
      return (a.shelter.name ?? '').localeCompare(b.shelter.name ?? '', 'ko')
    })
}

/**
 * 선택한 대피소의 좌표를 placeholder 지도 안 퍼센트 좌표(18~82%)로 바꾼다.
 * 대피소가 하나뿐이거나 좌표 범위가 없으면 가운데(50, 50)다.
 */
export function shelterPinPosition(
  shelters: readonly Shelter[],
  selected: Shelter | null,
): { x: number; y: number } {
  if (!selected || !hasValidCoords(selected)) return CENTER_PIN

  const valid = shelters.filter(hasValidCoords)
  if (valid.length < 2) return CENTER_PIN

  let minLat = Infinity
  let maxLat = -Infinity
  let minLng = Infinity
  let maxLng = -Infinity
  for (const s of valid) {
    if (s.latitude < minLat) minLat = s.latitude
    if (s.latitude > maxLat) maxLat = s.latitude
    if (s.longitude < minLng) minLng = s.longitude
    if (s.longitude > maxLng) maxLng = s.longitude
  }

  const span = PIN_MAX_PERCENT - PIN_MIN_PERCENT
  const x =
    maxLng > minLng
      ? Math.round(
          PIN_MIN_PERCENT +
            ((selected.longitude - minLng) / (maxLng - minLng)) * span,
        )
      : 50
  // 북쪽(위도가 큰 쪽)이 지도의 위쪽(y가 작은 쪽)이다.
  const y =
    maxLat > minLat
      ? Math.round(
          PIN_MAX_PERCENT -
            ((selected.latitude - minLat) / (maxLat - minLat)) * span,
        )
      : 50

  return { x, y }
}
