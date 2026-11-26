import { describe, expect, it } from 'vitest'
import type { ChildAlert, ChildAlertDetail } from '@/entities/alert/api'
import { REPLIED_ALERT_HOLD_MS } from '@/entities/alert/latest'
import {
  helpLockEndsAt,
  isAlertLockingLearning,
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

    expect(helpLockEndsAt(detail)).toBe(base + REPLIED_ALERT_HOLD_MS)
    expect(
      isAlertLockingLearning(detail, base + REPLIED_ALERT_HOLD_MS - 1),
    ).toBe(true)
    expect(isAlertLockingLearning(detail, base + REPLIED_ALERT_HOLD_MS)).toBe(
      false,
    )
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
