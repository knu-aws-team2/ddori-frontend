import { describe, expect, it } from 'vitest'
import { actionCardProgress } from '@/features/child-alerts/action-card-progress'

const cards = [
  { step: 1, text: '첫째' },
  { step: 2, text: '둘째' },
  { step: 3, text: '셋째' },
]

describe('actionCardProgress', () => {
  it('체크가 없으면 첫 카드가 현재다', () => {
    const p = actionCardProgress(cards, new Set())
    expect(p.current).toBe(0)
    expect(p.items[0].current).toBe(true)
    expect(p.doneCount).toBe(0)
    expect(p.total).toBe(3)
    expect(p.allDone).toBe(false)
    expect(p.items.map((i) => i.number)).toEqual([1, 2, 3])
  })

  it('첫 카드를 체크하면 다음이 현재다', () => {
    expect(actionCardProgress(cards, new Set([0])).current).toBe(1)
  })

  it('둘째만 체크해도 현재는 첫 미완료다', () => {
    const p = actionCardProgress(cards, new Set([1]))
    expect(p.current).toBe(0)
    expect(p.items[1].done).toBe(true)
  })

  it('모두 체크하면 allDone 이고 현재가 없다', () => {
    const p = actionCardProgress(cards, new Set([0, 1, 2]))
    expect(p.allDone).toBe(true)
    expect(p.current).toBeNull()
    expect(p.items.every((i) => !i.current)).toBe(true)
  })

  it('카드가 없으면 allDone 이 아니다', () => {
    const p = actionCardProgress([], new Set())
    expect(p).toEqual({
      items: [],
      current: null,
      doneCount: 0,
      total: 0,
      allDone: false,
    })
  })

  it('범위 밖 index 는 세지 않는다', () => {
    const p = actionCardProgress(cards, new Set([5, 0]))
    expect(p.doneCount).toBe(1)
  })
})
