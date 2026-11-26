import { describe, expect, it } from 'vitest'
import {
  isAlertShowing,
  pickLatestAlert,
  REPLIED_ALERT_HOLD_MS,
  replyHoldEndsAt,
} from '@/features/child-alerts/current-alert'

const NOW = Date.UTC(2026, 10, 25, 1, 0, 0)

describe('pickLatestAlert', () => {
  it('받은 시각이 가장 늦은 알림을 고른다', () => {
    expect(
      pickLatestAlert([
        { id: 1, issuedAt: '2026-11-25T00:00:00Z' },
        { id: 2, issuedAt: '2026-11-25T00:30:00.123456Z' },
        { id: 3, issuedAt: '2026-11-24T23:00:00Z' },
      ])?.id,
    ).toBe(2)
  })

  it('시각이 같거나 읽지 못하면 목록에서 앞선 알림을 고른다', () => {
    expect(
      pickLatestAlert([
        { id: 1, issuedAt: '2026-11-25T00:00:00Z' },
        { id: 2, issuedAt: '2026-11-25T00:00:00Z' },
      ])?.id,
    ).toBe(1)
    expect(pickLatestAlert([{ id: 4 }, { id: 5, issuedAt: '모름' }])?.id).toBe(
      4,
    )
  })

  it('id 가 없는 항목은 빼고, 없으면 null 이다', () => {
    expect(
      pickLatestAlert([{ issuedAt: '2026-11-25T00:30:00Z' }, { id: 7 }])?.id,
    ).toBe(7)
    expect(pickLatestAlert([])).toBeNull()
    expect(pickLatestAlert(undefined)).toBeNull()
  })
})

describe('replyHoldEndsAt, isAlertShowing', () => {
  it('응답하지 않았으면 계속 알림 화면이다', () => {
    expect(replyHoldEndsAt(null)).toBeNull()
    expect(isAlertShowing(null, NOW)).toBe(true)
  })

  it('응답했으면 응답 시각부터 정해진 시간 동안만 알림 화면이다', () => {
    const respondedAt = new Date(NOW).toISOString()
    const endsAt = replyHoldEndsAt({ status: 'SAFE', respondedAt })
    expect(endsAt).toBe(NOW + REPLIED_ALERT_HOLD_MS)
    expect(isAlertShowing(endsAt, NOW + REPLIED_ALERT_HOLD_MS - 1)).toBe(true)
    expect(isAlertShowing(endsAt, NOW + REPLIED_ALERT_HOLD_MS)).toBe(false)
  })

  it('이 화면에서 방금 보낸 응답은 서버 시각이 아니라 기기 시계로 저장된 시각부터 센다', () => {
    const respondedAt = new Date(NOW - 60 * 60 * 1000).toISOString()
    const local = { respondedAt, savedAt: NOW }
    expect(replyHoldEndsAt({ status: 'SAFE', respondedAt }, local)).toBe(
      NOW + REPLIED_ALERT_HOLD_MS,
    )
    // 서버가 다른 응답으로 바꿨으면 서버 시각을 쓴다.
    expect(
      replyHoldEndsAt(
        { status: 'HELP', respondedAt: new Date(NOW).toISOString() },
        local,
      ),
    ).toBe(NOW + REPLIED_ALERT_HOLD_MS)
    expect(
      replyHoldEndsAt(
        { status: 'HELP', respondedAt: '2026-11-25T00:00:00Z' },
        local,
      ),
    ).toBe(Date.UTC(2026, 10, 25) + REPLIED_ALERT_HOLD_MS)
  })

  it('응답 시각을 읽지 못하면 계속 보여 준다', () => {
    expect(replyHoldEndsAt({ status: 'HELP', respondedAt: '모름' })).toBeNull()
  })
})
