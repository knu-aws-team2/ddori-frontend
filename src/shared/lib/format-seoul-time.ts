// 아이가 읽기 쉬운 한국 시각. 기기 시간대와 상관없이 늘 Asia/Seoul 로 보여 준다.
const TIME_ZONE = 'Asia/Seoul'
// 끝에 Z 나 +09:00 같은 시간대가 있는지 본다.
const TIME_ZONE_SUFFIX = /(?:[zZ]|[+-]\d{2}:?\d{2})$/
const DAY_MS = 24 * 60 * 60 * 1000

const partsFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  hourCycle: 'h23',
})

type SeoulParts = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
}

function seoulParts(time: number): SeoulParts {
  const values: Record<string, number> = {}
  for (const part of partsFormat.formatToParts(time)) {
    if (part.type !== 'literal') values[part.type] = Number(part.value)
  }
  return {
    year: values.year ?? 0,
    month: values.month ?? 0,
    day: values.day ?? 0,
    hour: values.hour ?? 0,
    minute: values.minute ?? 0,
  }
}

/** UTC 시각 문자열을 밀리초로 읽는다. 시간대가 빠져 있어도 UTC 로 본다. 읽지 못하면 NaN. */
export function parseUtc(value: string | null | undefined): number {
  if (!value) return Number.NaN
  return Date.parse(TIME_ZONE_SUFFIX.test(value) ? value : `${value}Z`)
}

function dayLabel(target: SeoulParts, now: number): string {
  const sameDay = (other: SeoulParts) =>
    other.year === target.year &&
    other.month === target.month &&
    other.day === target.day
  if (sameDay(seoulParts(now))) return '오늘'
  if (sameDay(seoulParts(now - DAY_MS))) return '어제'
  return `${target.month}월 ${target.day}일`
}

function periodOf(hour: number): string {
  if (hour < 6) return '새벽'
  if (hour < 12) return '오전'
  if (hour < 18) return '오후'
  return '밤'
}

/**
 * "오늘 밤 11시 5분", "어제 오전 9시", "11월 20일 오후 3시 30분" 처럼 보여 준다.
 * 읽지 못하는 값이면 null.
 */
export function formatSeoulTime(
  value: string | null | undefined,
  now: number = Date.now(),
): string | null {
  const time = parseUtc(value)
  if (!Number.isFinite(time)) return null
  const parts = seoulParts(time)
  const hour = parts.hour % 12 || 12
  const minute = parts.minute ? ` ${parts.minute}분` : ''
  return `${dayLabel(parts, now)} ${periodOf(parts.hour)} ${hour}시${minute}`
}
