import { describe, expect, it } from 'vitest'
import type { ChildBadge } from '@/entities/badge/api'
import type { LessonStatus, TrainingSection } from '@/entities/training/api'
import { sectionProgress } from '@/features/training/section-progress'

function section(
  statuses: LessonStatus[],
  isNew: boolean[] = [],
): TrainingSection {
  return {
    id: 1,
    code: 'EARTHQUAKE',
    title: '흔들흔들! 지진에서 살아남기',
    disasterGroup: '지진',
    displayOrder: 1,
    completedLessonCount: statuses.filter((s) => s === 'COMPLETED').length,
    totalLessonCount: statuses.length,
    lessons: statuses.map((status, i) => ({
      id: i + 1,
      step: i + 1,
      title: `레슨 ${i + 1}`,
      status,
      isNew: isNew[i],
    })),
  }
}

const badge = (current: number, earned: boolean): ChildBadge => ({
  id: 2,
  code: 'EARTHQUAKE_MASTER',
  name: '튼튼 거북이',
  sectionId: 1,
  sectionCode: 'EARTHQUAKE',
  requiredLessonCount: 3,
  currentLessonCount: current,
  earned,
  earnedAt: earned ? '2026-11-25T09:00:00Z' : null,
})

describe('sectionProgress', () => {
  it('처음이면 시작, 하던 중이면 이어 하기', () => {
    expect(sectionProgress(section(['AVAILABLE', 'LOCKED'])).state).toBe(
      'start',
    )
    const p = sectionProgress(section(['COMPLETED', 'AVAILABLE', 'LOCKED']))
    expect(p.state).toBe('continue')
    expect(p.nextLesson?.id).toBe(2)
    expect(p.stamps).toBe(1)
    expect(p.earned).toBe(false)
  })

  it('할 레슨을 다 했으면 새 레슨을 기다린다', () => {
    const p = sectionProgress(section(['COMPLETED']))
    expect(p.state).toBe('waiting')
    expect(p.nextLesson).toBeNull()
  })

  it('배지를 받은 뒤 새 레슨이 생기면 새 레슨 도착', () => {
    const p = sectionProgress(
      section(
        ['COMPLETED', 'COMPLETED', 'COMPLETED', 'AVAILABLE'],
        [false, false, false, true],
      ),
    )
    expect(p.state).toBe('new')
    expect(p.earned).toBe(true)
    expect(p.stamps).toBe(3)
  })

  it('레슨이 3개보다 많아도 도장은 배지 기준만큼만 찍힌다', () => {
    const p = sectionProgress(
      section(['COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED']),
    )
    expect(p.stamps).toBe(3)
    expect(p.required).toBe(3)
  })

  it('배지 API 값이 있으면 그 값을 쓴다', () => {
    const p = sectionProgress(
      section(['COMPLETED', 'AVAILABLE']),
      badge(1, false),
    )
    expect(p.stamps).toBe(1)
    expect(p.earned).toBe(false)
    expect(sectionProgress(section(['COMPLETED']), badge(3, true)).earned).toBe(
      true,
    )
  })
})
