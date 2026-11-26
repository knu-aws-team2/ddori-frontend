// 학습 API 응답 타입. backend README(TRAIN-01~03)의 형식을 옮겼다.
// PR #48의 schema.d.ts(OpenAPI 생성 타입)가 main에 들어오면 그 타입으로 바꾸고 이 파일은 지운다.

export type KnownSectionCode = 'EARTHQUAKE' | 'WATER' | 'FIRE' | 'HEAT'
export type SectionCode = string
export type LessonStatus = 'COMPLETED' | 'AVAILABLE' | 'LOCKED'
export type QuestionType = 'OX' | 'MULTIPLE_CHOICE' | 'ORDERING'

export type LessonSummary = {
  id: number
  step: number
  title: string
  status: LessonStatus
  /**
   * 아이가 섹션을 끝낸 뒤 새로 생긴 레슨인지. backend #87(PR #90)에서 추가해 늘 온다.
   * 배포 전 서버처럼 값이 없으면 "새 레슨 도착!" 대신 "이어 하기"를 보여 준다.
   */
  isNew?: boolean
}

export type TrainingSection = {
  id: number
  code: SectionCode
  title: string
  disasterGroup: string
  displayOrder: number
  completedLessonCount: number
  totalLessonCount: number
  lessons: LessonSummary[]
}

export type Question = {
  id: number
  questionOrder: number
  type: QuestionType
  question: string
  options: string[]
  answer: string[]
  explanation: string
}

export type LessonDetail = {
  id: number
  sectionId: number
  sectionCode: SectionCode
  step: number
  title: string
  status: LessonStatus
  questions: Question[]
}

export type EarnedBadge = {
  id: number
  code: string
  name: string
  sectionId: number | null
}

export type LessonCompletion = {
  lessonId: number
  alreadyCompleted: boolean
  pointsEarned: number
  totalPoints: number
  level: number
  levelTitle: string
  leveledUp: boolean
  nextLessonId: number | null
  newBadge: EarnedBadge | null
}

/** GET /api/children/me/badges 한 건(backend ChildBadgeResponse). 획득하지 않은 배지도 진행도와 함께 온다. */
export type ChildBadge = {
  id: number
  code: string
  name: string
  /** 공통 배지(준비 새싹)는 null */
  sectionId: number | null
  sectionCode: SectionCode | null
  requiredLessonCount: number
  /** 받았으면 requiredLessonCount와 같고, 아니면 requiredLessonCount를 넘지 않는다 */
  currentLessonCount: number
  earned: boolean
  earnedAt: string | null
}
