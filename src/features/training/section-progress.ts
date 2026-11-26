import type { ChildBadge } from '@/entities/badge/api'
import type { LessonSummary, TrainingSection } from '@/entities/training/api'
import { SECTION_BADGE_LESSONS } from '@/features/training/section-meta'

/**
 * 학습 탭 카드 아래쪽에 무엇을 보여 줄지.
 * new: 섹션을 끝낸 뒤 새 레슨이 생김 / continue: 하던 중 / start: 처음 / waiting: 할 레슨이 없음
 */
export type SectionCardState = 'new' | 'continue' | 'start' | 'waiting'

export type SectionProgress = {
  state: SectionCardState
  /** 지금 열 수 있는 레슨. 없으면 null */
  nextLesson: LessonSummary | null
  /** 배지까지 필요한 레슨 수(도장 칸 수) */
  required: number
  /** 찍힌 도장 수 */
  stamps: number
  earned: boolean
}

/**
 * 섹션 하나의 배지 진행과 다음 레슨을 정한다.
 * 배지는 레슨 수가 아니라 고정 기준(3개)이라, 도장과 레슨 목록은 따로 센다(TRAIN-03).
 * 배지 API를 아직 못 받았으면 섹션의 완료 레슨 수로 같은 값을 계산한다.
 */
export function sectionProgress(
  section: TrainingSection,
  badge?: ChildBadge,
): SectionProgress {
  const completedCount = section.completedLessonCount ?? 0
  const lessons = section.lessons ?? []
  const required = badge?.requiredLessonCount ?? SECTION_BADGE_LESSONS
  const earned = badge?.earned ?? completedCount >= required
  const stamps = earned
    ? required
    : Math.min(badge?.currentLessonCount ?? completedCount, required)
  const nextLesson =
    lessons.find((lesson) => lesson.status === 'AVAILABLE') ?? null

  let state: SectionCardState
  if (!nextLesson) state = 'waiting'
  else if (nextLesson.isNew) state = 'new'
  else if (completedCount > 0) state = 'continue'
  else state = 'start'

  return { state, nextLesson, required, stamps, earned }
}

/** 배지 목록에서 섹션 배지를 찾는다 */
export function badgeOfSection(
  badges: ChildBadge[] | undefined,
  section: TrainingSection,
): ChildBadge | undefined {
  return badges?.find((badge) => badge.sectionCode === section.code)
}
