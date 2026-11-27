import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { AlertRecord } from '@/features/guardian-alerts/records'
import type { GuardianStatusMode } from '@/features/guardian-alerts/use-guardian-status'
import { useFreshRecords, useStatusSignal } from '@/pages/guardian/home-motion'

const alertRecord = (at: string): AlertRecord => ({
  kind: 'alert-received',
  at,
  disasterType: '지진',
})

const replyRecord = (at: string, status: 'SAFE' | 'HELP'): AlertRecord => ({
  kind: 'reply',
  at,
  childId: 10,
  childName: '김아이',
  status,
})

describe('home-motion', () => {
  it('useStatusSignal 은 loading 이나 error 를 거쳐 돌아오면 이전 signal 을 비운다', () => {
    const { result, rerender } = renderHook(
      ({ mode }: { mode: GuardianStatusMode }) => useStatusSignal(mode),
      { initialProps: { mode: 'waiting' as GuardianStatusMode } },
    )
    expect(result.current).toBeNull()

    rerender({ mode: 'safe' })
    expect(result.current).toEqual({ motion: 'hello', key: 1 })

    rerender({ mode: 'error' })
    expect(result.current).toBeNull()

    rerender({ mode: 'emergency' })
    expect(result.current).toBeNull()
  })

  it('useFreshRecords 는 ready 가 꺼졌다 다시 켜지면 복구 시점 기록을 이미 본 것으로 둔다', () => {
    const first = alertRecord('2026-11-27T06:00:00Z')
    const recovered = replyRecord('2026-11-27T06:01:00Z', 'SAFE')
    const streamed = replyRecord('2026-11-27T06:02:00Z', 'HELP')

    const { result, rerender } = renderHook(
      ({ records, ready }: { records: AlertRecord[]; ready: boolean }) =>
        useFreshRecords(records, ready),
      { initialProps: { records: [first], ready: true } },
    )
    expect(result.current(first)).toBe(false)

    rerender({ records: [], ready: false })
    rerender({ records: [recovered, first], ready: true })
    expect(result.current(recovered)).toBe(false)
    expect(result.current(first)).toBe(false)

    rerender({ records: [streamed, recovered, first], ready: true })
    expect(result.current(streamed)).toBe(true)
    expect(result.current(recovered)).toBe(false)
  })
})
