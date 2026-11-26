import type { ReplyLocation } from '@/entities/alert/api'

// 소수 넷째 자리(약 10m)까지 보여 준다. 그보다 자세한 값은 지도에서 본다.
const DIGITS = 4

/** "북위 35.8858, 동경 128.5828" 처럼 보여 준다. 남반구와 서반구는 남위, 서경으로 쓴다. */
export function formatCoordinates({
  latitude,
  longitude,
}: ReplyLocation): string {
  const lat = `${latitude < 0 ? '남위' : '북위'} ${Math.abs(latitude).toFixed(DIGITS)}`
  const lon = `${longitude < 0 ? '서경' : '동경'} ${Math.abs(longitude).toFixed(DIGITS)}`
  return `${lat}, ${lon}`
}

/** 정확도(미터)를 반올림한다. 없거나 읽지 못하면 null. */
export function roundedAccuracy(location: ReplyLocation): number | null {
  const { accuracyMeters } = location
  if (typeof accuracyMeters !== 'number' || !Number.isFinite(accuracyMeters))
    return null
  if (accuracyMeters < 0) return null
  return Math.round(accuracyMeters)
}
