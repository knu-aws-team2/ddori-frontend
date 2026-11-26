import { describe, expect, it } from 'vitest'
import type { GuardianAlert } from '@/entities/alert/api'
import type {
  NoResponseEvent,
  ReplyChangedEvent,
} from '@/entities/alert/guardian-events'
import {
  applyAlertReceived,
  applyNoResponse,
  applyReplyChanged,
  mergeSnapshot,
} from '@/features/guardian-alerts/merge'

const HELP_LOCATION = {
  latitude: 35.8858,
  longitude: 128.5828,
  accuracyMeters: 25,
}

function alerts(): GuardianAlert[] {
  return [
    {
      id: 3,
      disasterType: '지진',
      children: [
        {
          childId: 10,
          childName: '김아이',
          reply: {
            alertId: 3,
            status: 'HELP',
            location: HELP_LOCATION,
            // 소수 여섯 자리.
            respondedAt: '2026-11-25T03:12:45.123456Z',
          },
          remindCount: 0,
        },
        { childId: 11, childName: '이아이', remindCount: 0 },
      ],
    },
  ]
}

function replyEvent(overrides: Partial<ReplyChangedEvent>): ReplyChangedEvent {
  return {
    alertId: 3,
    childId: 10,
    status: 'SAFE',
    location: null,
    respondedAt: '2026-11-25T03:13:00Z',
    statusChanged: true,
    ...overrides,
  }
}

function noResponseEvent(overrides: Partial<NoResponseEvent>): NoResponseEvent {
  return {
    alertId: 3,
    childId: 11,
    remindCount: 1,
    maxRemindCount: 2,
    remindedAt: '2026-11-25T03:20:00.1Z',
    last: false,
    ...overrides,
  }
}

const childOf = (list: GuardianAlert[], childId: number) =>
  list[0]?.children?.find((child) => child.childId === childId)

describe('응답 이벤트 합치기', () => {
  it('더 늦은 응답으로 바꾸고 상태 변화를 알린다', () => {
    const result = applyReplyChanged(alerts(), replyEvent({}))
    expect(result.kind).toBe('changed')
    if (result.kind !== 'changed') return
    expect(childOf(result.alerts, 10)?.reply).toMatchObject({
      status: 'SAFE',
      respondedAt: '2026-11-25T03:13:00Z',
    })
    expect(result.change).toEqual({ kind: 'safe', childName: '김아이' })
  })

  it('더 이른 응답은 무시한다(소수 자릿수가 달라도 시각으로 비교한다)', () => {
    // 문자열로 비교하면 '...45.2Z' 가 '...45.123456Z' 보다 커서 늦은 값으로 잘못 본다.
    expect(
      applyReplyChanged(
        alerts(),
        replyEvent({ respondedAt: '2026-11-25T03:12:45.1Z' }),
      ).kind,
    ).toBe('ignored')
    const later = applyReplyChanged(
      alerts(),
      replyEvent({ respondedAt: '2026-11-25T03:12:45.2Z' }),
    )
    expect(later.kind).toBe('changed')
  })

  it('statusChanged 가 false 면 위치만 바꾸고 알리지 않는다', () => {
    const moved = { latitude: 35.9, longitude: 128.6, accuracyMeters: 10 }
    const result = applyReplyChanged(
      alerts(),
      replyEvent({
        // 상태 값이 달라도 위치만 바뀐 이벤트면 지금 상태를 둔다.
        status: 'SAFE',
        location: moved,
        statusChanged: false,
      }),
    )
    if (result.kind !== 'changed') throw new Error(result.kind)
    expect(childOf(result.alerts, 10)?.reply).toMatchObject({
      status: 'HELP',
      location: moved,
    })
    expect(result.change).toBeNull()
  })

  it('응답 전인 아이의 첫 응답은 statusChanged 와 상관없이 그대로 넣는다', () => {
    const result = applyReplyChanged(
      alerts(),
      replyEvent({
        childId: 11,
        status: 'HELP',
        location: HELP_LOCATION,
        statusChanged: false,
      }),
    )
    if (result.kind !== 'changed') throw new Error(result.kind)
    expect(childOf(result.alerts, 11)?.reply).toMatchObject({
      status: 'HELP',
      location: HELP_LOCATION,
    })
    expect(result.change).toEqual({ kind: 'help', childName: '이아이' })
  })

  it('캐시에 없는 알림이나 아이면 unknown 이다', () => {
    expect(applyReplyChanged(alerts(), replyEvent({ alertId: 99 })).kind).toBe(
      'unknown',
    )
    expect(applyReplyChanged(alerts(), replyEvent({ childId: 99 })).kind).toBe(
      'unknown',
    )
  })
})

describe('응답 없음 이벤트 합치기', () => {
  it('응답 전인 아이를 응답 없음으로 바꾼다', () => {
    const result = applyNoResponse(alerts(), noResponseEvent({}))
    if (result.kind !== 'changed') throw new Error(result.kind)
    expect(childOf(result.alerts, 11)).toMatchObject({
      remindCount: 1,
      noResponseSince: '2026-11-25T03:20:00.1Z',
      lastRemindedAt: '2026-11-25T03:20:00.1Z',
    })
    expect(result.change).toEqual({
      kind: 'no-response',
      childName: '이아이',
      remindCount: 1,
    })
  })

  it('다음 회차는 횟수와 마지막 재알림 시각을 바꾸고 처음 시각은 둔다. 같은 회차는 무시한다', () => {
    const first = applyNoResponse(alerts(), noResponseEvent({}))
    if (first.kind !== 'changed') throw new Error(first.kind)
    expect(applyNoResponse(first.alerts, noResponseEvent({})).kind).toBe(
      'ignored',
    )
    const second = applyNoResponse(
      first.alerts,
      noResponseEvent({ remindCount: 2, remindedAt: '2026-11-25T03:30:00Z' }),
    )
    if (second.kind !== 'changed') throw new Error(second.kind)
    expect(childOf(second.alerts, 11)).toMatchObject({
      remindCount: 2,
      noResponseSince: '2026-11-25T03:20:00.1Z',
      lastRemindedAt: '2026-11-25T03:30:00Z',
    })
  })

  it('그 아이에 응답이 있으면 무시한다', () => {
    expect(
      applyNoResponse(alerts(), noResponseEvent({ childId: 10 })).kind,
    ).toBe('ignored')
  })

  it('캐시에 없는 알림이나 아이면 unknown 이다', () => {
    expect(
      applyNoResponse(alerts(), noResponseEvent({ alertId: 99 })).kind,
    ).toBe('unknown')
    expect(
      applyNoResponse(alerts(), noResponseEvent({ childId: 99 })).kind,
    ).toBe('unknown')
  })
})

describe('새 알림 이벤트 합치기', () => {
  const received = (alertId: number) => ({
    alertId,
    disasterType: '지진',
    issuedAt: '2026-11-26T05:46:00Z',
    childIds: [10],
  })

  it('캐시에 없는 알림이면 unknown 이라 조회를 다시 부른다', () => {
    expect(applyAlertReceived(alerts(), received(12))).toEqual({
      kind: 'unknown',
    })
    expect(applyAlertReceived([], received(12))).toEqual({ kind: 'unknown' })
  })

  it('조회가 이미 그 알림을 받아 왔으면 무시한다', () => {
    expect(applyAlertReceived(alerts(), received(3))).toEqual({
      kind: 'ignored',
    })
  })
})

describe('조회 결과 합치기', () => {
  it('조회보다 늦게 받은 응답과 재알림 횟수, 마지막 재알림 시각은 지킨다', () => {
    const afterSafe = applyReplyChanged(alerts(), replyEvent({}))
    if (afterSafe.kind !== 'changed') throw new Error(afterSafe.kind)
    const afterNoResponse = applyNoResponse(
      afterSafe.alerts,
      noResponseEvent({}),
    )
    if (afterNoResponse.kind !== 'changed')
      throw new Error(afterNoResponse.kind)

    // 이벤트 전에 만든 조회 응답이 늦게 도착했다.
    const merged = mergeSnapshot(afterNoResponse.alerts, alerts())
    expect(childOf(merged, 10)?.reply?.status).toBe('SAFE')
    expect(childOf(merged, 11)).toMatchObject({
      remindCount: 1,
      noResponseSince: '2026-11-25T03:20:00.1Z',
      lastRemindedAt: '2026-11-25T03:20:00.1Z',
    })
  })

  it('마지막 재알림 시각은 조회와 캐시 중 늦은 쪽을 따른다', () => {
    const cached = alerts()
    cached[0]!.children![1] = {
      ...cached[0]!.children![1]!,
      remindCount: 1,
      noResponseSince: '2026-11-25T03:20:00Z',
      lastRemindedAt: '2026-11-25T03:20:00Z',
    }
    const fresh = alerts()
    fresh[0]!.children![1] = {
      ...fresh[0]!.children![1]!,
      remindCount: 2,
      noResponseSince: '2026-11-25T03:20:00Z',
      // 소수 자릿수가 달라도 시각으로 비교한다.
      lastRemindedAt: '2026-11-25T03:23:00.123456Z',
    }
    expect(childOf(mergeSnapshot(cached, fresh), 11)).toMatchObject({
      remindCount: 2,
      lastRemindedAt: '2026-11-25T03:23:00.123456Z',
    })
    expect(childOf(mergeSnapshot(fresh, cached), 11)).toMatchObject({
      remindCount: 2,
      lastRemindedAt: '2026-11-25T03:23:00.123456Z',
    })
  })

  it('조회가 더 늦은 응답을 담았으면 조회를 따른다', () => {
    const fresh = alerts()
    fresh[0]!.children![0]!.reply = {
      alertId: 3,
      status: 'SAFE',
      respondedAt: '2026-11-25T03:30:00Z',
    }
    expect(childOf(mergeSnapshot(alerts(), fresh), 10)?.reply?.status).toBe(
      'SAFE',
    )
  })

  it('알림 목록은 조회를 따른다', () => {
    expect(mergeSnapshot(alerts(), [])).toEqual([])
    expect(mergeSnapshot(undefined, alerts())).toEqual(alerts())
  })
})
