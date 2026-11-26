import type { ReplyLocation, ReplyStatus } from '@/entities/alert/api'
import type { SseEvent } from '@/shared/api/sse-parser'
import { parseUtc } from '@/shared/lib/format-seoul-time'

// 보호자 실시간 갱신 스트림(GET /api/guardians/me/events)의 이벤트.
// 명세(OpenAPI)에는 SSE 본문 스키마가 없어서, backend README 의 "보호자 실시간 갱신 스트림" 절을 따라 쓰는 필드만 적는다.
// 명세에 이벤트 스키마가 생기면 생성 타입으로 바꾼다.

/** 아이가 처음 응답했거나 응답이 바뀌었다. statusChanged 가 false 면 HELP 의 위치만 바뀐 것이다. */
export type ReplyChangedEvent = {
  alertId: number
  childId: number
  status: ReplyStatus
  /** SAFE 면 null. HELP 라도 위치를 못 받았으면 null. */
  location: ReplyLocation | null
  respondedAt: string
  statusChanged: boolean
}

/** 재알림 회차가 될 때까지 아이가 응답하지 않았다. 위치와 이름은 없다. */
export type NoResponseEvent = {
  alertId: number
  childId: number
  remindCount: number
  maxRemindCount: number
  remindedAt: string
  last: boolean
}

/**
 * 재난 알림이 새로 생겼다. 화면을 다시 불러오라는 신호로만 쓴다(쉬운 말, 원문, 아이 이름은 없다).
 * 보호자마다 한 번 오고, 그 보호자의 아이 중 이 알림을 받은 아이가 childIds 에 모두 들어 있다.
 */
export type AlertReceivedEvent = {
  alertId: number
  disasterType: string | null
  issuedAt: string | null
  childIds: number[]
}

export type GuardianStreamEvent =
  | { type: 'connected' }
  | { type: 'alert-received'; data: AlertReceivedEvent }
  | { type: 'reply-changed'; data: ReplyChangedEvent }
  | { type: 'no-response'; data: NoResponseEvent }

type Json = Record<string, unknown>

function isRecord(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const isId = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value)

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

const isTime = (value: unknown): value is string =>
  typeof value === 'string' && Number.isFinite(parseUtc(value))

function readLocation(value: unknown): ReplyLocation | null | undefined {
  if (value === null || value === undefined) return null
  if (!isRecord(value)) return undefined
  const { latitude, longitude, accuracyMeters } = value
  if (typeof latitude !== 'number' || !Number.isFinite(latitude))
    return undefined
  if (typeof longitude !== 'number' || !Number.isFinite(longitude))
    return undefined
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180)
    return undefined
  const accuracy =
    typeof accuracyMeters === 'number' &&
    Number.isFinite(accuracyMeters) &&
    accuracyMeters >= 0
      ? accuracyMeters
      : undefined
  return accuracy === undefined
    ? { latitude, longitude }
    : { latitude, longitude, accuracyMeters: accuracy }
}

function readReplyChanged(body: Json): ReplyChangedEvent | null {
  const { alertId, childId, status, respondedAt, statusChanged } = body
  if (!isId(alertId) || !isId(childId) || !isTime(respondedAt)) return null
  if (status !== 'SAFE' && status !== 'HELP') return null
  const location = readLocation(body.location)
  if (location === undefined) return null
  return {
    alertId,
    childId,
    status,
    location: status === 'SAFE' ? null : location,
    respondedAt,
    // 값이 없으면 상태가 바뀐 것으로 본다(응답 전체를 반영한다).
    statusChanged: statusChanged !== false,
  }
}

function readNoResponse(body: Json): NoResponseEvent | null {
  const { alertId, childId, remindCount, maxRemindCount, remindedAt, last } =
    body
  if (!isId(alertId) || !isId(childId) || !isCount(remindCount)) return null
  if (!isTime(remindedAt)) return null
  return {
    alertId,
    childId,
    remindCount,
    maxRemindCount: isCount(maxRemindCount) ? maxRemindCount : remindCount,
    remindedAt,
    last: last === true,
  }
}

// 다시 불러오라는 신호라 alertId 만 꼭 있어야 한다. 다른 값이 이상해도 신호는 버리지 않는다.
function readAlertReceived(body: Json): AlertReceivedEvent | null {
  const { alertId, disasterType, issuedAt, childIds } = body
  if (!isId(alertId)) return null
  return {
    alertId,
    disasterType: typeof disasterType === 'string' ? disasterType : null,
    issuedAt: isTime(issuedAt) ? issuedAt : null,
    childIds: Array.isArray(childIds) ? childIds.filter(isId) : [],
  }
}

/** 받은 SSE 이벤트를 읽는다. 모르는 이벤트이거나 모양이 맞지 않으면 null(무시한다). */
export function readGuardianStreamEvent(
  event: SseEvent,
): GuardianStreamEvent | null {
  if (event.event === 'connected') return { type: 'connected' }
  let body: unknown
  try {
    body = JSON.parse(event.data)
  } catch {
    return null
  }
  if (!isRecord(body)) return null
  if (event.event === 'alert-received') {
    const data = readAlertReceived(body)
    return data ? { type: 'alert-received', data } : null
  }
  if (event.event === 'reply-changed') {
    const data = readReplyChanged(body)
    return data ? { type: 'reply-changed', data } : null
  }
  if (event.event === 'no-response') {
    const data = readNoResponse(body)
    return data ? { type: 'no-response', data } : null
  }
  return null
}
