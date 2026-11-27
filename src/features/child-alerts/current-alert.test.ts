import { describe, expect, it } from 'vitest'
import { REPLIED_ALERT_HOLD_MS } from '@/entities/alert/latest'
import {
  isAlertShowing,
  replyHoldEndsAt,
  safeDismissSignature,
} from '@/features/child-alerts/current-alert'

const NOW = Date.UTC(2026, 10, 25, 1, 0, 0)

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

describe('safeDismissSignature', () => {
  it('SAFE 응답일 때만 닫기 식별자를 만들고, 알림 id 나 응답 시각이 바뀌면 달라진다', () => {
    expect(
      safeDismissSignature(null, 'SAFE', '2026-11-25T01:00:00Z'),
    ).toBeNull()
    expect(safeDismissSignature(5, null, '2026-11-25T01:00:00Z')).toBeNull()
    expect(safeDismissSignature(5, 'HELP', '2026-11-25T01:00:00Z')).toBeNull()

    const first = safeDismissSignature(5, 'SAFE', '2026-11-25T01:00:00Z')
    const later = safeDismissSignature(5, 'SAFE', '2026-11-25T01:05:00Z')
    const nextAlert = safeDismissSignature(6, 'SAFE', '2026-11-25T01:00:00Z')
    expect(first).toBe('5:2026-11-25T01:00:00Z')
    expect(later).not.toBe(first)
    expect(nextAlert).not.toBe(first)
  })
})
