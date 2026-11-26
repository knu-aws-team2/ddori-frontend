import { http, HttpResponse, type RequestHandler } from 'msw'
import type { ChildBadge } from '@/entities/badge/api'
import type {
  LessonCompletion,
  LessonDetail,
  LessonStatus,
  Question,
  TrainingSection,
} from '@/entities/training/api'
import type { KnownSectionCode } from '@/features/training/section-meta'
import { authenticateChild, authenticateGuardian, problem } from '@/mocks/auth'
import { findChildOf } from '@/mocks/db'

// 학습 목데이터. 문제는 backend 시드(V11__seed_training_data.sql)를 그대로 옮겼다.
// 지진 3단계("흔들림이 멈추면")는 backend 시드에 없다. 레슨 목록, 다음 레슨, 섹션 배지를 보기 위한 목데이터이고,
// 문제는 backend data/action-guides/earthquake.md의 "흔들림이 멈추거나 대피 후" 문장을 근거로 썼다.

type MockLesson = {
  id: number
  sectionCode: KnownSectionCode
  step: number
  title: string
  questions: Omit<Question, 'id' | 'questionOrder'>[]
}

const ox = (question: string, answer: 'O' | 'X', explanation: string) => ({
  type: 'OX' as const,
  question,
  options: ['O', 'X'],
  answer: [answer],
  explanation,
})

const choice = (
  question: string,
  options: string[],
  answer: string,
  explanation: string,
) => ({
  type: 'MULTIPLE_CHOICE' as const,
  question,
  options,
  answer: [answer],
  explanation,
})

const sections: Omit<
  TrainingSection,
  'lessons' | 'completedLessonCount' | 'totalLessonCount'
>[] = [
  {
    id: 1,
    code: 'EARTHQUAKE',
    title: '흔들흔들! 지진에서 살아남기',
    disasterGroup: '지진',
    displayOrder: 1,
  },
  {
    id: 2,
    code: 'WATER',
    title: '비와 물에서 안전 지키기',
    disasterGroup: '비와 물',
    displayOrder: 2,
  },
  {
    id: 3,
    code: 'FIRE',
    title: '불이 났을 때 대피하기',
    disasterGroup: '불',
    displayOrder: 3,
  },
  {
    id: 4,
    code: 'HEAT',
    title: '더운 여름 건강 지키기',
    disasterGroup: '더위',
    displayOrder: 4,
  },
]

const lessons: MockLesson[] = [
  {
    id: 1,
    sectionCode: 'EARTHQUAKE',
    step: 1,
    title: '집에서 흔들릴 때',
    questions: [
      ox(
        '땅이 흔들리면 책상 밑으로 들어가요.',
        'O',
        '책상 밑으로 들어가 다리를 꼭 잡아요.',
      ),
      ox(
        '흔들림이 멈추면 문을 열어 둬요.',
        'O',
        '나갈 길이 막히지 않게 문을 열어 둬요.',
      ),
      choice(
        '지진이 나면 ___ 밑으로 들어가 몸을 지켜요.',
        ['창문', '책상', '선반'],
        '책상',
        '흔들릴 때는 튼튼한 책상 밑이 안전해요.',
      ),
      ox(
        '지진이 나면 유리창 옆에 서 있어도 돼요.',
        'X',
        '유리가 깨질 수 있어 창문에서 떨어져요.',
      ),
    ],
  },
  {
    id: 2,
    sectionCode: 'EARTHQUAKE',
    step: 2,
    title: '밖으로 나갈 때',
    questions: [
      ox(
        '지진이 나면 엘리베이터를 타고 나가요.',
        'X',
        '엘리베이터가 멈출 수 있어 계단으로 가요.',
      ),
      choice(
        '건물 밖으로 나왔을 때 머리는 어떻게 지켜요?',
        ['건물 벽에 기대요', '그냥 서 있어요', '가방이나 손으로 감싸요'],
        '가방이나 손으로 감싸요',
        '떨어지는 물건을 피해 머리를 감싸요.',
      ),
      choice(
        '지진이 나면 어디로 가야 안전할까요?',
        ['좁은 골목길', '운동장 같은 넓은 곳', '지하 주차장'],
        '운동장 같은 넓은 곳',
        '물건이 떨어지지 않는 넓은 곳으로 가요.',
      ),
      {
        type: 'ORDERING',
        question: '지진이 났을 때 행동 순서를 맞춰 보세요.',
        options: [
          '넓은 곳으로 가요',
          '책상 밑으로 들어가요',
          '계단으로 밖으로 나가요',
        ],
        answer: [
          '책상 밑으로 들어가요',
          '계단으로 밖으로 나가요',
          '넓은 곳으로 가요',
        ],
        explanation: '몸을 지키고 계단으로 나와 넓은 곳으로 가요.',
      },
    ],
  },
  {
    id: 3,
    sectionCode: 'EARTHQUAKE',
    step: 3,
    title: '흔들림이 멈추면',
    questions: [
      ox(
        '흔들림이 멈추면 가족이 다치지 않았는지 살펴요.',
        'O',
        '먼저 다친 사람이 없는지 서로 확인해요.',
      ),
      choice(
        '다친 사람이 있으면 어디에 알려요?',
        ['119', '친구', '아무에게도'],
        '119',
        '다친 사람이 있으면 119에 알려요.',
      ),
      ox(
        '옷장 문은 아무 걱정 없이 활짝 열어요.',
        'X',
        '물건이 쏟아질 수 있어 조심히 열어요.',
      ),
      choice(
        '무엇을 보고 움직여요?',
        ['친구가 보낸 소문', '라디오나 안내 방송', '아무 정보 없이'],
        '라디오나 안내 방송',
        '라디오나 안내 방송을 듣고 움직여요.',
      ),
    ],
  },
  {
    id: 4,
    sectionCode: 'WATER',
    step: 1,
    title: '비가 많이 올 때',
    questions: [
      ox(
        '젖은 손으로 콘센트를 만지면 안 돼요.',
        'O',
        '젖은 손으로 전기 물건을 만지면 위험해요.',
      ),
      ox(
        '물에 잠긴 길은 장화를 신으면 건너도 돼요.',
        'X',
        '물에 잠긴 길이나 다리는 절대 건너지 않아요.',
      ),
      choice(
        '집 안에 물이 차오르면 어디로 가야 해요?',
        ['지하로 내려가요', '창문을 열어요', '높은 곳으로 가요'],
        '높은 곳으로 가요',
        '물이 조금이라도 차면 바로 높은 곳으로 가요.',
      ),
      choice(
        '태풍이 올 때 집 안에서는 어떻게 해요?',
        [
          '창문을 닫고 떨어져 있어요',
          '창문 앞에서 구경해요',
          '밖으로 나가 놀아요',
        ],
        '창문을 닫고 떨어져 있어요',
        '유리가 깨질 수 있어 창문에서 떨어져 있어요.',
      ),
    ],
  },
  {
    id: 5,
    sectionCode: 'FIRE',
    step: 1,
    title: '불이 났을 때',
    questions: [
      ox(
        '불을 보면 "불이야!" 하고 크게 외쳐요.',
        'O',
        '크게 외치거나 비상벨을 눌러 주변에 알려요.',
      ),
      ox(
        '문 손잡이가 뜨거우면 바로 문을 열어요.',
        'X',
        '문 밖에 불이 난 거라 문을 열지 않아요.',
      ),
      choice(
        '불이 나면 밖으로 어떻게 나가야 해요?',
        ['엘리베이터를 타고', '몸을 숙이고 계단으로', '천천히 걸어서'],
        '몸을 숙이고 계단으로',
        '엘리베이터 말고 계단으로 낮게 숙여 나가요.',
      ),
      choice(
        '불이 나면 119에는 언제 전화할까요?',
        ['연기 나는 방 안에서', '불 가까이에 가서', '안전한 밖으로 나온 뒤'],
        '안전한 밖으로 나온 뒤',
        '먼저 안전하게 밖으로 나온 뒤 신고해요.',
      ),
    ],
  },
  {
    id: 6,
    sectionCode: 'HEAT',
    step: 1,
    title: '아주 더울 때',
    questions: [
      ox(
        '아주 더운 날에는 물을 자주 마셔요.',
        'O',
        '물을 많이 마시고 커피나 콜라는 피해요.',
      ),
      ox(
        '더워서 어지러워도 참고 계속 놀아도 돼요.',
        'X',
        '어지러우면 바로 시원한 곳에서 쉬어야 해요.',
      ),
      choice(
        '더운 날 밖에 나갈 때 꼭 챙길 것은?',
        ['모자와 물병', '두꺼운 외투', '털장갑'],
        '모자와 물병',
        '햇빛을 가리는 모자와 물병을 꼭 챙겨요.',
      ),
      choice(
        '더운 날 머리가 아프고 속이 안 좋으면?',
        [
          '햇볕 아래서 더 뛰어요',
          '시원한 곳에서 물을 마셔요',
          '콜라를 빨리 마셔요',
        ],
        '시원한 곳에서 물을 마셔요',
        '시원한 곳으로 옮겨 쉬고 물을 천천히 마셔요.',
      ),
    ],
  },
]

const POINTS_PER_LEVEL = 30
const LEVEL_TITLES = [
  '새싹 대원',
  '꼬마 대원',
  '용감한 대원',
  '든든한 대원',
  '안전 지킴이',
]

function levelOf(points: number) {
  const level = Math.floor(points / POINTS_PER_LEVEL) + 1
  return { level, levelTitle: LEVEL_TITLES[Math.min(level, 5) - 1] }
}

/** 처음 열었을 때: 지진 1단계를 마친 상태(15P). 새로고침하면 처음으로 돌아간다. */
function createState() {
  return { completed: new Map<number, number>([[1, 15]]) }
}

let state = createState()

/** 학습 목데이터(state)가 누구의 기록인지. childToken() 의 기본 아이(김아이)다. */
const TRAINING_CHILD_ID = 10

/** 테스트끼리 상태가 섞이지 않게 처음 상태로 되돌린다. */
export function resetTrainingMock(): void {
  state = createState()
}

function statusOf(lesson: MockLesson): LessonStatus {
  if (state.completed.has(lesson.id)) return 'COMPLETED'
  const firstOpen = lessons.find(
    (l) => l.sectionCode === lesson.sectionCode && !state.completed.has(l.id),
  )
  return firstOpen?.id === lesson.id ? 'AVAILABLE' : 'LOCKED'
}

function sectionResponse(): TrainingSection[] {
  return sections.map((section) => {
    const own = lessons.filter((l) => l.sectionCode === section.code)
    const summaries = own.map((l) => ({
      id: l.id,
      step: l.step,
      title: l.title,
      status: statusOf(l),
      isNew: false,
    }))
    return {
      ...section,
      completedLessonCount: summaries.filter((l) => l.status === 'COMPLETED')
        .length,
      totalLessonCount: summaries.length,
      lessons: summaries,
    }
  })
}

function lessonResponse(lesson: MockLesson): LessonDetail {
  const section = sections.find((s) => s.code === lesson.sectionCode)!
  return {
    id: lesson.id,
    sectionId: section.id,
    sectionCode: lesson.sectionCode,
    step: lesson.step,
    title: lesson.title,
    status: statusOf(lesson),
    questions: lesson.questions.map((q, i) => ({
      ...q,
      id: lesson.id * 10 + i + 1,
      questionOrder: i + 1,
    })),
  }
}

const SECTION_BADGES: Record<
  KnownSectionCode,
  { id: number; code: string; name: string; sectionId: number }
> = {
  EARTHQUAKE: {
    id: 2,
    code: 'EARTHQUAKE_MASTER',
    name: '튼튼 거북이',
    sectionId: 1,
  },
  WATER: { id: 3, code: 'WATER_MASTER', name: '우산 지킴이', sectionId: 2 },
  FIRE: { id: 4, code: 'FIRE_MASTER', name: '불조심 소방관', sectionId: 3 },
  HEAT: { id: 5, code: 'HEAT_MASTER', name: '더위 지킴이', sectionId: 4 },
}

/** 섹션 레슨 3개를 처음 다 마친 순간 섹션 배지를 준다(TRAIN-03). 준비 새싹은 처음 상태에서 이미 받았다. */
function newBadgeFor(lesson: MockLesson, alreadyCompleted: boolean) {
  if (alreadyCompleted) return null
  const done = lessons.filter(
    (l) => l.sectionCode === lesson.sectionCode && state.completed.has(l.id),
  ).length
  return done === 3 ? SECTION_BADGES[lesson.sectionCode] : null
}

/**
 * GET /api/children/me/badges. backend V12 시드와 같은 5종, 진행도는 ChildBadgeService와 같이 계산한다.
 * completed 를 넘기지 않으면 학습 목데이터의 아이(김아이, id 10)의 완료 기록을 쓴다.
 */
function badgeResponse(
  completed: ReadonlyMap<number, number> = state.completed,
): ChildBadge[] {
  const doneIn = (code: KnownSectionCode) =>
    lessons.filter((l) => l.sectionCode === code && completed.has(l.id)).length
  const row = (
    id: number,
    code: string,
    name: string,
    section: { id: number; code: KnownSectionCode } | null,
    required: number,
    done: number,
  ): ChildBadge => {
    const earned = done >= required
    return {
      id,
      code,
      name,
      sectionId: section?.id ?? null,
      sectionCode: section?.code ?? null,
      requiredLessonCount: required,
      currentLessonCount: Math.min(done, required),
      earned,
      earnedAt: earned ? '2026-11-25T09:00:00Z' : null,
    }
  }
  return [
    row(1, 'FIRST_TRAINING', '준비 새싹', null, 1, completed.size),
    ...Object.entries(SECTION_BADGES).map(([code, b]) =>
      row(
        b.id,
        b.code,
        b.name,
        { id: b.sectionId, code: code as KnownSectionCode },
        3,
        doneIn(code as KnownSectionCode),
      ),
    ),
  ]
}

const BASE = '/api/children/me/training'

/** 학습·배지 MSW 핸들러. backend 처럼 아이 토큰이 없으면 401, 보호자 토큰이면 403 을 돌려준다. */
export const trainingHandlers: RequestHandler[] = [
  http.get(`${BASE}/sections`, ({ request }) => {
    const auth = authenticateChild(request)
    if ('error' in auth) return auth.error
    return HttpResponse.json(sectionResponse())
  }),

  http.get('/api/children/me/badges', ({ request }) => {
    const auth = authenticateChild(request)
    if ('error' in auth) return auth.error
    return HttpResponse.json(badgeResponse())
  }),

  // 보호자가 보는 내 아이 배지. 학습 목데이터는 김아이(id 10) 한 명 것이라, 다른 아이는 아직 훈련 전으로 둔다.
  // backend 처럼 남의 아이와 없는 아이는 둘 다 404 CHILD_NOT_FOUND 다.
  http.get(
    '/api/guardians/me/children/:childId/badges',
    ({ request, params }) => {
      const auth = authenticateGuardian(request)
      if ('error' in auth) return auth.error
      const child = findChildOf(auth.guardian.id, Number(params.childId))
      if (!child) {
        return problem(404, 'CHILD_NOT_FOUND', '아이를 찾을 수 없어요.')
      }
      return HttpResponse.json(
        badgeResponse(
          child.id === TRAINING_CHILD_ID ? state.completed : new Map(),
        ),
      )
    },
  ),

  http.get(`${BASE}/lessons/:lessonId`, ({ request, params }) => {
    const auth = authenticateChild(request)
    if ('error' in auth) return auth.error
    const lesson = lessons.find((l) => l.id === Number(params.lessonId))
    if (!lesson) return problem(404, 'LESSON_NOT_FOUND', '없는 레슨이에요.')
    if (statusOf(lesson) === 'LOCKED')
      return problem(403, 'LESSON_LOCKED', '아직 잠긴 레슨이에요.')
    return HttpResponse.json(lessonResponse(lesson))
  }),

  http.post(
    `${BASE}/lessons/:lessonId/completion`,
    async ({ request, params }) => {
      const auth = authenticateChild(request)
      if ('error' in auth) return auth.error
      const lesson = lessons.find((l) => l.id === Number(params.lessonId))
      if (!lesson) return problem(404, 'LESSON_NOT_FOUND', '없는 레슨이에요.')
      if (statusOf(lesson) === 'LOCKED')
        return problem(403, 'LESSON_LOCKED', '아직 잠긴 레슨이에요.')

      const body = (await request.json()) as { wrongQuestionIds?: number[] }
      const wrong = new Set(body.wrongQuestionIds ?? []).size
      const alreadyCompleted = state.completed.has(lesson.id)
      const before = [...state.completed.values()].reduce((a, b) => a + b, 0)
      const pointsEarned = alreadyCompleted
        ? 0
        : wrong === 0
          ? 15
          : wrong === 1
            ? 10
            : 8
      if (!alreadyCompleted) state.completed.set(lesson.id, pointsEarned)
      const totalPoints = before + pointsEarned

      const next = lessons.find(
        (l) =>
          l.sectionCode === lesson.sectionCode && statusOf(l) === 'AVAILABLE',
      )
      const completion: LessonCompletion = {
        lessonId: lesson.id,
        alreadyCompleted,
        pointsEarned,
        totalPoints,
        ...levelOf(totalPoints),
        leveledUp: levelOf(totalPoints).level > levelOf(before).level,
        nextLessonId: next?.id ?? null,
        newBadge: newBadgeFor(lesson, alreadyCompleted),
      }
      return HttpResponse.json(completion)
    },
  ),
]
