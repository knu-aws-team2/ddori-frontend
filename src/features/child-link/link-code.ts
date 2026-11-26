// 연결 코드는 숫자 6자리 문자열이다. 앞자리 0 을 지키려고 숫자로 바꾸지 않는다.
const LINK_CODE_PATTERN = /^\d{6}$/
// backend 가 정한 연결 코드 유효 시간.
export const LINK_CODE_LIFETIME_MS = 10 * 60 * 1000
// 끝에 Z 나 +09:00 같은 시간대가 있는지 본다.
const TIME_ZONE_SUFFIX = /(?:[zZ]|[+-]\d{2}:?\d{2})$/

/** 화면에 보여 줄 연결 코드. 화면 상태로만 들고, 저장소·URL·Query 캐시에는 두지 않는다. */
export type IssuedLinkCode = {
  code: string
  /** 이 시각(밀리초)이 지나면 코드를 감춘다. */
  deadline: number
}

/** linkCodeExpiresAt 은 UTC 다. 시간대가 빠져 있어도 UTC 로 읽는다. 읽지 못하면 NaN. */
function parseUtc(value: string | undefined): number {
  if (!value) return Number.NaN
  return Date.parse(TIME_ZONE_SUFFIX.test(value) ? value : `${value}Z`)
}

/**
 * 등록·재발급 응답에서 코드와 감출 시각을 읽는다. 코드가 6자리 숫자가 아니면 null.
 * 기기 시계가 늦어도 받은 때부터 10분을 넘겨 보여 주지 않는다.
 * 만료 시각을 읽지 못하면 받은 때부터 10분으로 본다.
 */
export function readIssuedLinkCode(
  response: { linkCode?: string; linkCodeExpiresAt?: string },
  receivedAt: number = Date.now(),
): IssuedLinkCode | null {
  const { linkCode } = response
  if (typeof linkCode !== 'string' || !LINK_CODE_PATTERN.test(linkCode)) {
    return null
  }
  const latest = receivedAt + LINK_CODE_LIFETIME_MS
  const expiresAt = parseUtc(response.linkCodeExpiresAt)
  return {
    code: linkCode,
    deadline: Number.isFinite(expiresAt) ? Math.min(expiresAt, latest) : latest,
  }
}

/** 남은 시간을 "9분 05초" 처럼 쓴다. 초는 올림한다. */
export function formatRemaining(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}분 ${String(seconds).padStart(2, '0')}초`
}
