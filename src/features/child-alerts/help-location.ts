import type { ReplyLocation } from '@/entities/alert/api'

// "도와줘요"에 붙일 위치. 위치는 돌려주기만 하고 저장하거나 로그에 남기지 않는다.

/** 브라우저에 맡기는 위치 찾기 제한 시간. 권한을 묻는 동안은 세지 않는 브라우저가 있다. */
export const LOCATION_TIMEOUT_MS = 10_000
/** 권한 창이 떠 있거나 브라우저가 답하지 않아도 이 시간이 지나면 위치 없이 끝낸다. */
export const LOCATION_GIVE_UP_MS = 20_000
/** 이만큼 지난 위치까지는 다시 찾지 않고 쓴다. */
const LOCATION_MAX_AGE_MS = 30_000

function inRange(value: number, limit: number): boolean {
  return Number.isFinite(value) && value >= -limit && value <= limit
}

/**
 * 받은 좌표를 API 가 받는 값으로 바꾼다.
 * 위도, 경도가 범위 밖이거나 숫자가 아니면 null. 정확도만 이상하면 정확도만 뺀다.
 */
export function toReplyLocation(coords: {
  latitude: number
  longitude: number
  accuracy?: number | null
}): ReplyLocation | null {
  const { latitude, longitude, accuracy } = coords
  if (!inRange(latitude, 90) || !inRange(longitude, 180)) return null
  const location: ReplyLocation = { latitude, longitude }
  if (
    typeof accuracy === 'number' &&
    Number.isFinite(accuracy) &&
    accuracy >= 0
  ) {
    location.accuracyMeters = accuracy
  }
  return location
}

/**
 * "도와줘요"를 눌렀을 때만 부른다. 권한도 이때 처음 묻는다. 지켜보지(watch) 않고 한 번만 찾는다.
 * 거부, 시간 초과, 미지원, 이상한 값이면 null 로 끝난다.
 */
export function findHelpLocation(): Promise<ReplyLocation | null> {
  return new Promise((resolve) => {
    let settled = false
    const finish = (location: ReplyLocation | null) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      resolve(location)
    }
    const timer = window.setTimeout(() => finish(null), LOCATION_GIVE_UP_MS)
    const geolocation =
      typeof navigator === 'undefined' ? undefined : navigator.geolocation
    if (!geolocation) {
      finish(null)
      return
    }
    try {
      geolocation.getCurrentPosition(
        (position) => finish(toReplyLocation(position.coords)),
        () => finish(null),
        {
          enableHighAccuracy: true,
          timeout: LOCATION_TIMEOUT_MS,
          maximumAge: LOCATION_MAX_AGE_MS,
        },
      )
    } catch {
      finish(null)
    }
  })
}
