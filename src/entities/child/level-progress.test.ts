import { describe, expect, it } from 'vitest'
import {
  POINTS_PER_LEVEL,
  calculateLevelProgress,
  levelTitleOf,
} from '@/entities/child/level-progress'

describe('calculateLevelProgress', () => {
  it('0P일 때는 LV.1이고 다음 레벨까지 30P 남는다', () => {
    expect(calculateLevelProgress(0)).toEqual({
      level: 1,
      currentPoints: 0,
      pointsPerLevel: POINTS_PER_LEVEL,
      remainingPoints: 30,
      percent: 0,
      nextLevel: 2,
      nextLevelTitle: '꼬마 대원',
      changesTitle: true,
    })
  })

  it('42P일 때는 LV.2에서 12P 모였고 LV.3 용감한 대원까지 18P 남는다', () => {
    expect(calculateLevelProgress(42, 2)).toEqual({
      level: 2,
      currentPoints: 12,
      pointsPerLevel: 30,
      remainingPoints: 18,
      percent: 40,
      nextLevel: 3,
      nextLevelTitle: '용감한 대원',
      changesTitle: true,
    })
  })

  it('딱 30P 경계에서는 새 레벨의 0/30으로 시작한다', () => {
    const progress = calculateLevelProgress(30)
    expect(progress.level).toBe(2)
    expect(progress.currentPoints).toBe(0)
    expect(progress.remainingPoints).toBe(30)
    expect(progress.nextLevel).toBe(3)
    expect(progress.nextLevelTitle).toBe('용감한 대원')
  })

  it('LV.5 이후에는 칭호가 안전 지킴이로 유지되고 레벨 숫자만 오른다', () => {
    const progress = calculateLevelProgress(135, 5)
    expect(progress.currentPoints).toBe(15)
    expect(progress.remainingPoints).toBe(15)
    expect(progress.percent).toBe(50)
    expect(progress.nextLevel).toBe(6)
    expect(progress.nextLevelTitle).toBe('안전 지킴이')
    expect(progress.changesTitle).toBe(false)
  })

  it('음수나 비유한 포인트가 들어와도 0P, LV.1로 안전하게 다룬다', () => {
    const progress = calculateLevelProgress(-10)
    expect(progress.level).toBe(1)
    expect(progress.currentPoints).toBe(0)
    expect(progress.remainingPoints).toBe(30)
    expect(levelTitleOf(0)).toBe('새싹 대원')

    const nanProgress = calculateLevelProgress(Number.NaN, Number.NaN)
    expect(nanProgress.level).toBe(1)
    expect(nanProgress.currentPoints).toBe(0)
    expect(nanProgress.remainingPoints).toBe(30)
    expect(levelTitleOf(Number.NaN)).toBe('새싹 대원')
  })
})
