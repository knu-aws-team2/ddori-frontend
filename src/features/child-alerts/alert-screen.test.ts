import { describe, expect, it } from 'vitest'
import type { ChildAlert, ChildAlertDetail } from '@/entities/alert/api'
import {
  alertScreenOf,
  savedReplyOf,
} from '@/features/child-alerts/alert-screen'

describe('alertScreenOf', () => {
  it.each([
    [{ kind: 'none' } as const, null, 'alert'],
    [{ kind: 'safe' } as const, null, 'safe'],
    [{ kind: 'help' } as const, null, 'help'],
    [{ kind: 'helpLocating' } as const, null, 'help'],
    [
      { kind: 'helpLocationFailed', reason: 'unavailable' } as const,
      null,
      'help',
    ],
  ])('%o 는 %s 저장값일 때 %s 화면이다', (view, saved, screen) => {
    expect(alertScreenOf(view, saved)).toBe(screen)
  })

  it('보내는 중에는 앞서 저장된 응답의 화면에 머문다', () => {
    const view = { kind: 'saving', status: 'SAFE', slow: false } as const
    expect(alertScreenOf(view, null)).toBe('alert')
    expect(alertScreenOf(view, 'HELP')).toBe('help')
  })

  it('못 보냈으면 오류에 담긴 저장값의 화면에 머문다', () => {
    const error = {
      kind: 'error',
      status: 'SAFE',
      reason: 'general',
      canRetry: true,
    } as const
    expect(alertScreenOf({ ...error, saved: 'HELP' }, null)).toBe('help')
    expect(alertScreenOf({ ...error, saved: null }, null)).toBe('alert')
  })
})

describe('savedReplyOf', () => {
  it('상세의 myReply 상태를 돌려준다', () => {
    const detail: ChildAlertDetail = {
      id: 1,
      myReply: { alertId: 1, status: 'HELP', respondedAt: '' },
    }
    expect(savedReplyOf(detail)).toBe('HELP')
  })

  it('목록 값이거나 응답이 없으면 null 이다', () => {
    const listed: ChildAlert = { id: 1 }
    expect(savedReplyOf(listed)).toBeNull()
    expect(savedReplyOf({ id: 1, myReply: undefined } as ChildAlert)).toBeNull()
    expect(savedReplyOf(null)).toBeNull()
  })
})
