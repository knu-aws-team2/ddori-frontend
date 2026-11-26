import { disasterTypeOf } from '@/entities/alert/disaster-type'
import type {
  ChildState,
  ChildStatus,
  GuardianCardKind,
  HelpLocation,
} from '@/features/guardian-alerts/child-state'
import {
  formatCoordinates,
  roundedAccuracy,
} from '@/features/guardian-alerts/format-location'
import type { StatusChange } from '@/features/guardian-alerts/merge'
import { guardianAlertMessages as m } from '@/features/guardian-alerts/messages'
import type { AlertRecord } from '@/features/guardian-alerts/records'
import type { StreamStatus } from '@/features/guardian-alerts/stream-connection'
import { formatSeoulTime } from '@/shared/lib/format-seoul-time'

// 화면(#26)이 그대로 쓰는 글. 상태 값에서 문구를 고르는 규칙만 둔다(화면 JSX 는 없다).

// 이름을 다 쓰면 카드 제목이 길어진다. 이보다 많으면 "모두"로 쓴다.
const MAX_NAMED_CHILDREN = 2

/** 아이 상태 한 줄 글(아이별 상태 목록의 배지). */
export function childStateLabel(state: ChildState): string {
  switch (state.kind) {
    case 'help':
      return m.stateHelp
    case 'safe':
      return m.stateSafe
    case 'no-response':
      return state.remindCount > 0
        ? m.stateNoResponseReminded(state.remindCount)
        : m.stateNoResponse
    case 'waiting':
      return m.stateWaiting
  }
}

/**
 * StatusCard 제목과 설명.
 * - 긴급: 도와줘요라고 답한 아이 이름만 쓴다.
 * - 안전: 아이 이름을 쓰고, 셋 이상이면 "모두"로 쓴다.
 * - 응답대기: 아이가 한 명이면 그 아이 상태, 여럿이면 기다리는 아이 수를 쓴다.
 */
export function cardText(
  kind: GuardianCardKind,
  statuses: readonly ChildStatus[],
): { title: string; body: string } {
  if (kind === 'idle') return { title: m.cardIdle, body: m.cardIdleBody }
  if (kind === 'emergency') {
    const names = statuses
      .filter(({ state }) => state.kind === 'help')
      .map(({ childName }) => childName)
      .join(', ')
    return { title: m.cardHelp(names), body: m.cardHelpBody }
  }
  if (kind === 'safe') {
    const names =
      statuses.length > MAX_NAMED_CHILDREN
        ? m.allChildren
        : statuses.map(({ childName }) => childName).join(', ')
    return { title: m.cardSafe(names), body: m.cardSafeBody }
  }
  const only = statuses.length === 1 ? statuses[0] : undefined
  const waitingCount = statuses.filter(
    ({ state }) => state.kind === 'waiting' || state.kind === 'no-response',
  ).length
  return {
    title: m.cardWaiting,
    body: only ? childStateLabel(only.state) : m.cardWaitingBody(waitingCount),
  }
}

/** 최근 기록 한 줄. time 은 "오늘 오후 3시 5분" 같은 한국 시각이고, 읽지 못하면 "받은 시각을 몰라요". */
export function recordText(
  record: AlertRecord,
  now: number = Date.now(),
): { text: string; time: string } {
  const time = formatSeoulTime(record.at, now) ?? m.unknownTime
  switch (record.kind) {
    case 'alert-received':
      return {
        text: m.alertReceived(disasterTypeOf(record.disasterType).label),
        time,
      }
    case 'reply':
      return {
        text:
          record.status === 'HELP'
            ? m.replyHelp(record.childName)
            : m.replySafe(record.childName),
        time,
      }
    case 'no-response':
      return {
        text:
          record.remindCount > 0
            ? m.noResponseReminded(record.childName, record.remindCount)
            : m.noResponse(record.childName),
        time,
      }
  }
}

/**
 * 스트림으로 상태가 바뀌었을 때 읽기 프로그램에 알릴 글. 화면은 help 를 role="alert", 나머지를 role="status" 로 알린다.
 */
export function announcementText(change: StatusChange): string {
  switch (change.kind) {
    case 'help':
      return m.replyHelp(change.childName)
    case 'safe':
      return m.replySafe(change.childName)
    case 'no-response':
      return change.remindCount > 0
        ? m.noResponseReminded(change.childName, change.remindCount)
        : m.noResponse(change.childName)
  }
}

/**
 * 연결 상태 안내. 보여 줄 것이 없으면 null.
 * 처음 여는 중(connecting)은 불러오는 중 화면이 따로 있어, 이미 보여 주는 값이 있을 때만 알린다.
 */
export function connectionNotice(
  status: StreamStatus,
  { online, hasData }: { online: boolean; hasData: boolean },
): string | null {
  if (status === 'stopped') return m.stopped
  if (status === 'reconnecting') {
    return online ? m.reconnecting : m.reconnectingOffline
  }
  if (status === 'connecting' && hasData) return m.connecting
  return null
}

/** 도와줘요 위치 글. 위치를 못 받았으면 summary 가 못 받았다는 안내이고 coordinates, receivedAt 은 null 이다. */
export function helpLocationText(
  help: HelpLocation,
  now: number = Date.now(),
): {
  heading: string
  summary: string
  coordinates: string | null
  receivedAt: string | null
} {
  const heading = m.locationHeading(help.childName)
  const { location } = help
  if (!location) {
    return {
      heading,
      summary: m.locationMissing,
      coordinates: null,
      receivedAt: null,
    }
  }
  const accuracy = roundedAccuracy(location)
  const time = formatSeoulTime(help.respondedAt, now)
  return {
    heading,
    summary:
      accuracy === null
        ? m.locationReceived
        : m.locationReceivedWithAccuracy(accuracy),
    coordinates: formatCoordinates(location),
    receivedAt: time ? m.locationReceivedAt(time) : null,
  }
}
