import { describe, expect, it } from 'vitest'
import { formatSeoulTime } from '@/shared/lib/format-seoul-time'

// 한국 시간 2026-11-25 10:00.
const NOW = Date.UTC(2026, 10, 25, 1, 0, 0)

describe('formatSeoulTime', () => {
  it('UTC 시각을 한국 시간으로 바꿔 오늘, 어제를 붙인다', () => {
    expect(formatSeoulTime('2026-11-25T00:05:00Z', NOW)).toBe(
      '오늘 오전 9시 5분',
    )
    // 한국 시간 11월 24일 23:30.
    expect(formatSeoulTime('2026-11-24T14:30:00Z', NOW)).toBe(
      '어제 밤 11시 30분',
    )
  })

  it('이틀 전부터는 날짜를 쓰고, 0분이면 분을 빼고, 새벽과 오후를 나눈다', () => {
    expect(formatSeoulTime('2026-11-20T06:00:00Z', NOW)).toBe(
      '11월 20일 오후 3시',
    )
    expect(formatSeoulTime('2026-11-19T15:30:00Z', NOW)).toBe(
      '11월 20일 새벽 12시 30분',
    )
    expect(formatSeoulTime('2026-11-20T03:00:00Z', NOW)).toBe(
      '11월 20일 오후 12시',
    )
  })

  it('소수 초와 시간대 없는 값도 UTC 로 읽는다', () => {
    expect(formatSeoulTime('2026-11-25T00:05:00.123456Z', NOW)).toBe(
      '오늘 오전 9시 5분',
    )
    expect(formatSeoulTime('2026-11-25T00:05:00', NOW)).toBe(
      '오늘 오전 9시 5분',
    )
  })

  it('읽지 못하는 값이면 null 이다', () => {
    expect(formatSeoulTime(undefined, NOW)).toBeNull()
    expect(formatSeoulTime('어제쯤', NOW)).toBeNull()
  })
})
