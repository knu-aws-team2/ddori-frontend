import type {
  GuardianAlert,
  GuardianChildReply,
  ReplyLocation,
} from '@/entities/alert/api'
import { REPLIED_ALERT_HOLD_MS } from '@/entities/alert/latest'
import { parseUtc } from '@/shared/lib/format-seoul-time'

/**
 * 알림 하나에 대한 아이 한 명의 상태. backend README 의 "보호자 아이 상태 조회" 판정을 따른다.
 * reply 가 있으면 응답(괜찮아요, 도와줘요), 없고 noResponseSince 가 있으면 응답 없음, 둘 다 없으면 응답 기다리는 중.
 */
export type ChildState =
  | { kind: 'help'; location: ReplyLocation | null; respondedAt: string | null }
  | { kind: 'safe'; respondedAt: string | null }
  | { kind: 'no-response'; remindCount: number }
  | { kind: 'waiting' }

export function childStateOf(child: GuardianChildReply): ChildState {
  // 명세 타입에는 null 이 없지만 backend 는 없으면 null 을 준다.
  const reply = child.reply ?? null
  if (reply?.status === 'HELP') {
    return {
      kind: 'help',
      location: reply.location ?? null,
      respondedAt: reply.respondedAt ?? null,
    }
  }
  if (reply?.status === 'SAFE') {
    return { kind: 'safe', respondedAt: reply.respondedAt ?? null }
  }
  if (child.noResponseSince) {
    return { kind: 'no-response', remindCount: child.remindCount ?? 0 }
  }
  return { kind: 'waiting' }
}

export type ListedAlert = GuardianAlert & { id: number }

/** 아이 한 명과 그 상태. id 가 없는 아이는 이벤트와 맞춰 볼 수 없어 빼고 만든다. */
export type ChildStatus = {
  childId: number
  childName: string
  state: ChildState
}

/** 알림의 아이별 상태(아이 id 순, backend 가 준 순서). */
export function childStatusesOf(
  alert: GuardianAlert | null | undefined,
): ChildStatus[] {
  return (alert?.children ?? []).flatMap((child) =>
    typeof child.childId === 'number'
      ? [
          {
            childId: child.childId,
            childName: child.childName ?? '',
            state: childStateOf(child),
          },
        ]
      : [],
  )
}

/**
 * 받은 시각(issuedAt)이 가장 늦은 알림. id 가 없는 알림은 뺀다.
 * 시각이 같거나 읽지 못하면 목록 순서(backend 가 최신순으로 준다)에서 앞선 것을 고른다.
 */
export function pickLatestGuardianAlert(
  alerts: readonly GuardianAlert[] | null | undefined,
): ListedAlert | null {
  let picked: ListedAlert | null = null
  let pickedTime = -Infinity
  for (const alert of alerts ?? []) {
    if (typeof alert.id !== 'number') continue
    const time = parseUtc(alert.issuedAt)
    const comparable = Number.isFinite(time) ? time : -Infinity
    if (picked === null || comparable > pickedTime) {
      picked = { ...alert, id: alert.id }
      pickedTime = comparable
    }
  }
  return picked
}

/**
 * 보호자 StatusCard 네 가지(Figma 48:170).
 * - `idle`: 대기(P-01). 알림이 없다.
 * - `waiting`: 응답대기(P-02). 응답 전이거나 응답 없음(재알림)인 아이가 있다.
 * - `safe`: 안전(P-03). 모든 아이가 괜찮아요다.
 * - `emergency`: 긴급(P-04). 한 아이라도 도와줘요다.
 */
export type GuardianCardKind = 'idle' | 'waiting' | 'safe' | 'emergency'

/**
 * 가장 최근 알림 한 건의 아이별 상태로 카드 하나를 고른다. README 의 "보호자 실시간 상태" 절에도 적는다.
 * 1. 아이가 없으면(알림이 없거나, 알림에 맞춰 볼 아이가 없으면) 대기다.
 * 2. 한 아이라도 도와줘요면 긴급이다. 다른 아이가 응답 전이거나 괜찮아요여도 긴급이 먼저다.
 * 3. 모든 아이가 괜찮아요면 안전이다.
 * 4. 그 밖(응답 전이나 응답 없음인 아이가 있음)은 응답대기다.
 */
export function cardKindOf(statuses: readonly ChildStatus[]): GuardianCardKind {
  if (statuses.length === 0) return 'idle'
  if (statuses.some(({ state }) => state.kind === 'help')) return 'emergency'
  if (statuses.every(({ state }) => state.kind === 'safe')) return 'safe'
  return 'waiting'
}

/** 도와줘요라고 답한 아이와 그 위치. 위치를 못 받았으면 location 이 null 이다. */
export type HelpLocation = {
  childId: number
  childName: string
  location: ReplyLocation | null
  respondedAt: string | null
}

export function helpLocationsOf(
  statuses: readonly ChildStatus[],
): HelpLocation[] {
  return statuses.flatMap(({ childId, childName, state }) =>
    state.kind === 'help'
      ? [
          {
            childId,
            childName,
            location: state.location,
            respondedAt: state.respondedAt,
          },
        ]
      : [],
  )
}

/**
 * 안전(P-03) 화면을 그만 보여 줄 시각(밀리초).
 * 모든 아이가 괜찮아요로 답한 상태에서만 계산하며, 가장 늦은 응답 시각부터 REPLIED_ALERT_HOLD_MS 뒤다.
 * 안전 상태가 아니거나 응답 시각을 읽지 못하면 null(계속 보여 줌)이다.
 */
export function safeHoldEndsAt(
  statuses: readonly ChildStatus[],
): number | null {
  if (cardKindOf(statuses) !== 'safe') return null
  let latest = -Infinity
  for (const { state } of statuses) {
    if (state.kind !== 'safe') return null
    const respondedAt = parseUtc(state.respondedAt)
    if (!Number.isFinite(respondedAt)) return null
    if (respondedAt > latest) latest = respondedAt
  }
  return Number.isFinite(latest) ? latest + REPLIED_ALERT_HOLD_MS : null
}

/** holdEndsAt(safeHoldEndsAt 결과) 기준으로 지금 안전 화면을 보여 줄지. */
export function isSafeHolding(
  holdEndsAt: number | null,
  now: number = Date.now(),
): boolean {
  return holdEndsAt === null || now < holdEndsAt
}

/**
 * 안전(P-03) 화면을 "확인했어요"로 닫을 때 저장하는 식별자.
 * 안전 상태가 아니면(응답대기, 긴급, 대기) 닫을 수 없으므로 null 이다.
 * 알림 id 와 아이별 응답 시각을 함께 넣어, 새 알림이 오거나 아이가 도와줘요 뒤 다시 괜찮아요로 바꾸면 다시 열린다.
 */
export function safeDismissSignature(
  alertId: number | null,
  statuses: readonly ChildStatus[],
): string | null {
  if (alertId === null || cardKindOf(statuses) !== 'safe') return null
  const parts = [...statuses]
    .sort((a, b) => a.childId - b.childId)
    .map(
      ({ childId, state }) =>
        `${childId}@${state.kind === 'safe' ? (state.respondedAt ?? '') : ''}`,
    )
  return `${alertId}:${parts.join(',')}`
}
