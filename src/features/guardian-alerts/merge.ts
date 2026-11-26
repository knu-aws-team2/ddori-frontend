import type {
  AlertReply,
  GuardianAlert,
  GuardianChildReply,
} from '@/entities/alert/api'
import type {
  AlertReceivedEvent,
  NoResponseEvent,
  ReplyChangedEvent,
} from '@/entities/alert/guardian-events'
import { parseUtc } from '@/shared/lib/format-seoul-time'

// 보호자 아이 상태 캐시에 조회 응답과 스트림 이벤트를 합치는 규칙. backend README 의 "보호자 실시간 갱신 스트림" 절을 따른다.
// - 같은 (알림, 아이)는 respondedAt 이 더 늦은 응답을 남긴다. 문자열이 아니라 시각으로 읽어 비교한다(소수 자릿수가 다를 수 있다).
// - statusChanged 가 false 면 위치만 바꾼다.
// - 그 아이에 응답(reply)이 있으면 no-response 는 무시한다.
// - no-response 는 noResponseSince(처음 응답 없음이 된 시각)는 두고 lastRemindedAt(마지막 재알림 시각)을 이벤트의 remindedAt 으로 바꾼다.
// - 캐시에 없는 알림이나 아이의 이벤트면 unknown 을 돌려준다(부르는 쪽이 초기 조회를 다시 부른다).
// - alert-received 는 본문을 캐시에 넣지 않는다. 캐시에 없는 알림이면 unknown 이라 조회를 다시 불러 새 알림을 받는다.

/** 화면이 읽기 프로그램에 알릴 상태 변화. 같은 응답을 다시 받으면 만들지 않는다. */
export type StatusChange =
  | { kind: 'help'; childName: string }
  | { kind: 'safe'; childName: string }
  | { kind: 'no-response'; childName: string; remindCount: number }

export type MergeResult =
  | { kind: 'unknown' }
  | { kind: 'ignored' }
  | {
      kind: 'changed'
      alerts: GuardianAlert[]
      change: StatusChange | null
    }

/** 읽지 못하는 시각은 가장 이른 시각으로 본다. */
function timeOf(value: string | null | undefined): number {
  const time = parseUtc(value)
  return Number.isFinite(time) ? time : Number.NEGATIVE_INFINITY
}

/** 둘 중 늦은 시각. 하나만 있으면 그것을, 둘 다 없으면 첫 값(null 이나 undefined)을 돌려준다. */
function laterOf<T extends string | null | undefined>(a: T, b: T): T {
  if (!a) return b || a
  if (!b) return a
  return timeOf(b) > timeOf(a) ? b : a
}

function findChild(
  alerts: readonly GuardianAlert[],
  alertId: number,
  childId: number,
): GuardianChildReply | undefined {
  return alerts
    .find((alert) => alert.id === alertId)
    ?.children?.find((child) => child.childId === childId)
}

function replaceChild(
  alerts: readonly GuardianAlert[],
  alertId: number,
  childId: number,
  update: (child: GuardianChildReply) => GuardianChildReply,
): GuardianAlert[] {
  return alerts.map((alert) =>
    alert.id !== alertId
      ? alert
      : {
          ...alert,
          children: alert.children?.map((child) =>
            child.childId === childId ? update(child) : child,
          ),
        },
  )
}

/**
 * 새 알림을 캐시에 직접 넣지 않는다. 이벤트에는 쉬운 말, 원문, 아이 이름이 없어서 조회 응답으로 채운다.
 * connected 뒤 조회가 이미 이 알림을 받아 왔으면 다시 부르지 않는다.
 */
export function applyAlertReceived(
  alerts: readonly GuardianAlert[],
  event: AlertReceivedEvent,
): MergeResult {
  return alerts.some((alert) => alert.id === event.alertId)
    ? { kind: 'ignored' }
    : { kind: 'unknown' }
}

export function applyReplyChanged(
  alerts: readonly GuardianAlert[],
  event: ReplyChangedEvent,
): MergeResult {
  const child = findChild(alerts, event.alertId, event.childId)
  if (!child) return { kind: 'unknown' }
  const previous = child.reply ?? null
  // 이미 더 늦은 응답이 있으면(조회가 이벤트보다 늦게 온 응답을 담았으면) 이 이벤트는 옛 값이다.
  if (previous && timeOf(previous.respondedAt) > timeOf(event.respondedAt)) {
    return { kind: 'ignored' }
  }
  // 위치만 바뀌었다. 상태는 지금 것을 둔다.
  const locationOnly = !event.statusChanged && previous?.status !== undefined
  const next: AlertReply = locationOnly
    ? {
        ...previous,
        location: event.location ?? undefined,
        respondedAt: event.respondedAt,
      }
    : {
        alertId: event.alertId,
        status: event.status,
        location: event.location ?? undefined,
        respondedAt: event.respondedAt,
      }
  const statusChanged = previous?.status !== next.status
  const childName = child.childName ?? ''
  return {
    kind: 'changed',
    alerts: replaceChild(alerts, event.alertId, event.childId, (item) => ({
      ...item,
      reply: next,
    })),
    change:
      statusChanged && next.status
        ? { kind: next.status === 'HELP' ? 'help' : 'safe', childName }
        : null,
  }
}

export function applyNoResponse(
  alerts: readonly GuardianAlert[],
  event: NoResponseEvent,
): MergeResult {
  const child = findChild(alerts, event.alertId, event.childId)
  if (!child) return { kind: 'unknown' }
  // 응답이 있으면 응답을 우선한다.
  if (child.reply) return { kind: 'ignored' }
  const remindCount = child.remindCount ?? 0
  // 같은 회차나 옛 회차를 다시 받았다.
  if (child.noResponseSince && event.remindCount <= remindCount) {
    return { kind: 'ignored' }
  }
  const nextCount = Math.max(remindCount, event.remindCount)
  return {
    kind: 'changed',
    alerts: replaceChild(alerts, event.alertId, event.childId, (item) => ({
      ...item,
      remindCount: nextCount,
      // 처음 응답 없음이 된 시각은 바꾸지 않는다.
      noResponseSince: item.noResponseSince || event.remindedAt,
      lastRemindedAt: event.remindedAt,
    })),
    change: {
      kind: 'no-response',
      childName: child.childName ?? '',
      remindCount: nextCount,
    },
  }
}

/**
 * 초기 조회(또는 다시 부른 조회) 결과에 캐시를 합친다. 알림과 아이 목록은 조회 결과를 따르되,
 * 조회가 시작된 뒤 이벤트로 받은 더 늦은 응답과 재알림 횟수, 마지막 재알림 시각은 지킨다.
 */
export function mergeSnapshot(
  cached: readonly GuardianAlert[] | undefined,
  fresh: GuardianAlert[],
): GuardianAlert[] {
  if (!cached || cached.length === 0) return fresh
  return fresh.map((alert) => ({
    ...alert,
    children: alert.children?.map((child) => {
      if (typeof alert.id !== 'number' || typeof child.childId !== 'number')
        return child
      const known = findChild(cached, alert.id, child.childId)
      if (!known) return child
      const freshReply = child.reply ?? null
      const knownReply = known.reply ?? null
      // 응답은 지워지지 않으므로, 조회에 없고 캐시에 있으면 조회 뒤에 온 응답이다.
      const reply =
        knownReply &&
        (!freshReply ||
          timeOf(knownReply.respondedAt) > timeOf(freshReply.respondedAt))
          ? knownReply
          : freshReply
      return {
        ...child,
        reply: reply ?? child.reply,
        remindCount: Math.max(child.remindCount ?? 0, known.remindCount ?? 0),
        noResponseSince: child.noResponseSince || known.noResponseSince,
        lastRemindedAt: laterOf(child.lastRemindedAt, known.lastRemindedAt),
      }
    }),
  }))
}
