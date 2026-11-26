import { describe, expect, it } from 'vitest'
import type { ChildAlert, ChildAlertDetail } from '@/entities/alert/api'
import {
  HELP_LOCK_HOLD_MS,
  helpLockEndsAt,
  isAlertLockingLearning,
  pickLatestAlert,
} from '@/features/training/learning-lock'

const alert = (id: number, issuedAt: string): ChildAlert => ({
  id,
  disasterType: '지진',
  emergencyStep: '긴급재난',
  issuedAt,
  conversionStatus: 'DONE',
  easyMessage: '땅이 흔들려요.',
  terms: [],
  originalMessage: '[행정안전부] 지진 발생',
})

const detailWithReply = (
  myReply?: ChildAlertDetail['myReply'],
): ChildAlertDetail => ({
  ...alert(5, '2026-11-26T10:00:00Z'),
  myReply,
  actionCards: [],
})

describe('learning-lock', () => {
  it('가장 늦게 받은 알림을 고르고 id 가 없는 항목은 건너뛴다', () => {
    const picked = pickLatestAlert([
      alert(1, '2026-11-26T09:00:00Z'),
      { disasterType: '호우', issuedAt: '2026-11-26T12:00:00Z' },
      alert(5, '2026-11-26T10:00:00Z'),
      alert(3, '2026-11-26T09:30:00Z'),
    ])
    expect(picked?.id).toBe(5)
    expect(pickLatestAlert([])).toBeNull()
  })

  it('미응답 알림이면 잠그고, SAFE 로 응답하면 즉시 잠금을 푼다', () => {
    expect(isAlertLockingLearning(undefined)).toBe(false)
    expect(isAlertLockingLearning(detailWithReply(undefined))).toBe(true)
    expect(
      isAlertLockingLearning(
        detailWithReply({
          alertId: 5,
          status: 'SAFE',
          respondedAt: '2026-11-26T10:01:00Z',
        }),
      ),
    ).toBe(false)
  })

  it('HELP 응답은 30분 동안 잠그고, 30분이 지나면 잠금을 푼다', () => {
    const respondedAt = '2026-11-26T10:00:00Z'
    const base = Date.parse(respondedAt)
    const detail = detailWithReply({
      alertId: 5,
      status: 'HELP',
      respondedAt,
    })

    expect(helpLockEndsAt(detail)).toBe(base + HELP_LOCK_HOLD_MS)
    expect(isAlertLockingLearning(detail, base + HELP_LOCK_HOLD_MS - 1)).toBe(
      true,
    )
    expect(isAlertLockingLearning(detail, base + HELP_LOCK_HOLD_MS)).toBe(false)
  })

  it('HELP 응답 시각을 읽지 못하면 안전 쪽으로 잠근다', () => {
    const detail = detailWithReply({
      alertId: 5,
      status: 'HELP',
      respondedAt: 'invalid-date',
    })
    expect(helpLockEndsAt(detail)).toBeNull()
    expect(isAlertLockingLearning(detail)).toBe(true)
  })
})
