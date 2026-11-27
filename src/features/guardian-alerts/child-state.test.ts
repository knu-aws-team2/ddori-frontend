import { describe, expect, it } from 'vitest'
import type { GuardianChildReply } from '@/entities/alert/api'
import { REPLIED_ALERT_HOLD_MS } from '@/entities/alert/latest'
import {
  cardKindOf,
  childStateOf,
  childStatusesOf,
  helpLocationsOf,
  isSafeHolding,
  pickLatestGuardianAlert,
  safeDismissSignature,
  safeHoldEndsAt,
  type ChildState,
  type ChildStatus,
} from '@/features/guardian-alerts/child-state'
import {
  formatCoordinates,
  roundedAccuracy,
} from '@/features/guardian-alerts/format-location'

// backend 는 없는 값을 null 로 준다. 명세 타입에는 null 이 없어 바꿔 넣는다.
const NULL = null as unknown as undefined
const HERE = { latitude: 35.8858, longitude: 128.5828, accuracyMeters: 25 }

const status = (childId: number, state: ChildState): ChildStatus => ({
  childId,
  childName: `아이${childId}`,
  state,
})
const help = (childId: number) =>
  status(childId, { kind: 'help', location: HERE, respondedAt: 't' })
const safe = (childId: number) =>
  status(childId, { kind: 'safe', respondedAt: 't' })
const waiting = (childId: number) => status(childId, { kind: 'waiting' })
const noResponse = (childId: number) =>
  status(childId, { kind: 'no-response', remindCount: 1 })

describe('아이 상태 판정', () => {
  it('응답이 있으면 응답, 없고 noResponseSince 가 있으면 응답 없음, 둘 다 없으면 기다리는 중', () => {
    expect(
      childStateOf({
        reply: { status: 'HELP', location: NULL, respondedAt: 't' },
        noResponseSince: '2026-11-25T03:20:00Z',
      }),
    ).toEqual({ kind: 'help', location: null, respondedAt: 't' })
    expect(
      childStateOf({ reply: { status: 'SAFE', respondedAt: 't' } }),
    ).toEqual({ kind: 'safe', respondedAt: 't' })
    expect(
      childStateOf({
        reply: NULL,
        remindCount: 2,
        noResponseSince: '2026-11-25T03:20:00Z',
      }),
    ).toEqual({ kind: 'no-response', remindCount: 2 })
    expect(
      childStateOf({ reply: NULL, remindCount: 0, noResponseSince: NULL }),
    ).toEqual({ kind: 'waiting' })
  })

  it('아이별 상태는 id 가 없는 아이를 뺀다', () => {
    const children: GuardianChildReply[] = [
      { childId: 10, childName: '김아이' },
      { childName: 'id 없음' },
    ]
    expect(childStatusesOf({ id: 1, children })).toEqual([
      { childId: 10, childName: '김아이', state: { kind: 'waiting' } },
    ])
    expect(childStatusesOf(null)).toEqual([])
  })
})

describe('가장 최근 알림', () => {
  it('받은 시각이 가장 늦은 알림을 고르고, id 가 없는 알림은 뺀다', () => {
    expect(
      pickLatestGuardianAlert([
        { id: 1, issuedAt: '2026-11-25T03:00:00Z' },
        { issuedAt: '2026-11-25T05:00:00Z' },
        { id: 2, issuedAt: '2026-11-25T04:00:00.5Z' },
        { id: 3, issuedAt: '2026-11-25T04:00:00.123456789Z' },
      ])?.id,
    ).toBe(2)
  })

  it('시각이 같거나 읽지 못하면 목록에서 앞선 것을 고른다', () => {
    expect(
      pickLatestGuardianAlert([
        { id: 1, issuedAt: '2026-11-25T03:00:00Z' },
        { id: 2, issuedAt: '2026-11-25T03:00:00Z' },
      ])?.id,
    ).toBe(1)
    expect(pickLatestGuardianAlert([{ id: 4 }, { id: 5 }])?.id).toBe(4)
    expect(pickLatestGuardianAlert([])).toBeNull()
  })
})

describe('StatusCard 고르기', () => {
  it('아이가 없으면 대기다', () => {
    expect(cardKindOf([])).toBe('idle')
  })

  it('한 아이라도 도와줘요면 다른 아이 상태와 상관없이 긴급이다', () => {
    expect(cardKindOf([safe(1), waiting(2), help(3)])).toBe('emergency')
    expect(cardKindOf([noResponse(1), help(2)])).toBe('emergency')
    expect(cardKindOf([help(1)])).toBe('emergency')
  })

  it('모두 괜찮아요면 안전이다', () => {
    expect(cardKindOf([safe(1), safe(2)])).toBe('safe')
  })

  it('응답 전이나 응답 없음인 아이가 있으면 응답대기다', () => {
    expect(cardKindOf([safe(1), waiting(2)])).toBe('waiting')
    expect(cardKindOf([safe(1), noResponse(2)])).toBe('waiting')
    expect(cardKindOf([noResponse(1)])).toBe('waiting')
  })

  it('도와줘요 위치는 도와줘요라고 답한 아이만 담는다', () => {
    expect(helpLocationsOf([safe(1), help(2)])).toEqual([
      { childId: 2, childName: '아이2', location: HERE, respondedAt: 't' },
    ])
  })
})

describe('안전 화면 유지와 닫기 식별자', () => {
  const NOW = Date.UTC(2026, 10, 25, 1, 0, 0)
  const safeAt = (childId: number, respondedAt: string | null) =>
    status(childId, { kind: 'safe', respondedAt })

  it('모든 아이가 안전일 때 가장 늦은 응답 시각부터 정해진 시간 동안만 유지한다', () => {
    const first = new Date(NOW).toISOString()
    const second = new Date(NOW + 60_000).toISOString()
    const endsAt = safeHoldEndsAt([safeAt(1, first), safeAt(2, second)])
    expect(endsAt).toBe(NOW + 60_000 + REPLIED_ALERT_HOLD_MS)
    expect(
      isSafeHolding(endsAt, NOW + 60_000 + REPLIED_ALERT_HOLD_MS - 1),
    ).toBe(true)
    expect(isSafeHolding(endsAt, NOW + 60_000 + REPLIED_ALERT_HOLD_MS)).toBe(
      false,
    )
  })

  it('안전 상태가 아니거나 응답 시각을 읽지 못하면 자동 복귀 시각이 없다', () => {
    expect(safeHoldEndsAt([])).toBeNull()
    expect(safeHoldEndsAt([help(1)])).toBeNull()
    expect(
      safeHoldEndsAt([safeAt(1, '2026-11-25T01:00:00Z'), waiting(2)]),
    ).toBeNull()
    expect(safeHoldEndsAt([safeAt(1, '모름')])).toBeNull()
    expect(isSafeHolding(null, NOW)).toBe(true)
  })

  it('안전 상태일 때만 닫기 식별자를 만들고, 알림 id 나 응답 시각이 바뀌면 달라진다', () => {
    expect(safeDismissSignature(null, [safeAt(1, 't1')])).toBeNull()
    expect(safeDismissSignature(5, [help(1)])).toBeNull()
    expect(safeDismissSignature(5, [waiting(1)])).toBeNull()

    const first = safeDismissSignature(5, [safeAt(1, 't1'), safeAt(2, 't2')])
    const reordered = safeDismissSignature(5, [
      safeAt(2, 't2'),
      safeAt(1, 't1'),
    ])
    const updated = safeDismissSignature(5, [safeAt(1, 't1'), safeAt(2, 't3')])
    const nextAlert = safeDismissSignature(6, [
      safeAt(1, 't1'),
      safeAt(2, 't2'),
    ])
    expect(first).toBe('5:1@t1,2@t2')
    expect(reordered).toBe(first)
    expect(updated).not.toBe(first)
    expect(nextAlert).not.toBe(first)
  })
})

describe('위치 글', () => {
  it('위경도를 넷째 자리까지 보여 준다', () => {
    expect(
      formatCoordinates({ latitude: 35.88584, longitude: 128.58281 }),
    ).toBe('북위 35.8858, 동경 128.5828')
    expect(formatCoordinates({ latitude: -33.8688, longitude: -70.1 })).toBe(
      '남위 33.8688, 서경 70.1000',
    )
  })

  it('정확도는 반올림하고, 없으면 null', () => {
    expect(
      roundedAccuracy({ latitude: 0, longitude: 0, accuracyMeters: 24.6 }),
    ).toBe(25)
    expect(roundedAccuracy({ latitude: 0, longitude: 0 })).toBeNull()
  })
})
