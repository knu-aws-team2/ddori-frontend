import { delay, http, HttpResponse, type RequestHandler } from 'msw'
import type {
  AdminLessonCreateRequest,
  AdminQuestionRequest,
  AdminQuestionType,
  AdminTopicSuggestion,
  CandidateRejection,
  QuestionCandidate,
  QuestionCandidateRequest,
  RejectionReason,
} from '@/entities/admin/api'
import {
  addAdminLesson,
  authenticateAdmin,
  findAdminSection,
} from '@/mocks/admin'
import { type FieldError, problem } from '@/mocks/auth'

// 관리자 레슨 만들기와 문제 검수(SYSTEM-03) MSW 핸들러.
// backend AdminTrainingLessonController, AdminQuestionCandidateController 와 같은 규칙으로 답한다.
// 후보 만들기는 AI 대신 아래 후보 묶음에서 요청한 수만큼 돌려 가며 꺼낸다.

// 개발 서버에서는 실제처럼 몇 초 기다리고, 테스트에서는 바로 답한다.
const GENERATION_DELAY_MS = import.meta.env.MODE === 'test' ? 0 : 3000

const QUOTES = {
  elevator:
    '엘리베이터에 있을 때는 모든 층의 버튼을 눌러 가장 먼저 열리는 층에서 내린 후 계단을 이용합니다.',
  trapped: '엘리베이터에 갇혔을 때는 인터폰으로 구조를 요청합니다.',
  stairs: '흔들림이 멈추면 계단을 이용하여 밖으로 대피합니다.',
  open: '건물 밖으로 나오면 담장이나 건물에서 떨어진 넓은 공간으로 대피합니다.',
  noElevator: '지진이 발생하면 엘리베이터를 이용하지 말고 계단을 이용합니다.',
} as const

type PoolItem = Omit<QuestionCandidate, 'sourceUri'>

const quake = (
  item: Omit<PoolItem, 'sourceId' | 'relevanceScore'>,
  relevanceScore: number,
): PoolItem => ({ ...item, sourceId: 'earthquake.md', relevanceScore })

const POOL: Record<AdminQuestionType, PoolItem[]> = {
  OX: [
    quake(
      {
        type: 'OX',
        question: '지진이 나서 흔들릴 때는 엘리베이터를 타고 빨리 내려가요.',
        options: ['O', 'X'],
        answer: ['X'],
        explanation: '지진이 나면 엘리베이터가 멈출 수 있어요. 계단을 써요.',
        sourceQuote: QUOTES.noElevator,
      },
      0.86,
    ),
    quake(
      {
        type: 'OX',
        question: '엘리베이터 안에서 흔들리면 모든 층 버튼을 눌러요.',
        options: ['O', 'X'],
        answer: ['O'],
        explanation: '모든 층 버튼을 누르면 가까운 층에서 문이 열려요.',
        sourceQuote: QUOTES.elevator,
      },
      0.84,
    ),
    quake(
      {
        type: 'OX',
        question: '엘리베이터에 갇히면 문을 억지로 열고 나가요.',
        options: ['O', 'X'],
        answer: ['X'],
        explanation: '갇히면 인터폰으로 도와 달라고 하고 기다려요.',
        sourceQuote: QUOTES.trapped,
      },
      0.79,
    ),
    quake(
      {
        type: 'OX',
        question: '흔들림이 멈추면 계단으로 밖에 나가요.',
        options: ['O', 'X'],
        answer: ['O'],
        explanation: '흔들림이 멈춘 뒤에 계단으로 천천히 나가요.',
        sourceQuote: QUOTES.stairs,
      },
      0.77,
    ),
  ],
  MULTIPLE_CHOICE: [
    quake(
      {
        type: 'MULTIPLE_CHOICE',
        question: '엘리베이터 안에서 지진이 나면 가장 먼저 무엇을 해야 할까요?',
        options: [
          '엘리베이터 문을 힘껏 밀어 열어요',
          '모든 층 버튼을 눌러 먼저 열리는 층에서 내려요',
          '문이 열릴 때까지 가만히 서 있어요',
        ],
        answer: ['모든 층 버튼을 눌러 먼저 열리는 층에서 내려요'],
        explanation: '모든 층 버튼을 누르면 가까운 층에 멈춰 내릴 수 있어요.',
        sourceQuote: QUOTES.elevator,
      },
      0.82,
    ),
    quake(
      {
        type: 'MULTIPLE_CHOICE',
        question: '엘리베이터에 갇혔을 때는 어떻게 해야 할까요?',
        options: [
          '문을 발로 세게 차요',
          '인터폰으로 도와 달라고 해요',
          '천장으로 올라가요',
        ],
        answer: ['인터폰으로 도와 달라고 해요'],
        explanation: '인터폰으로 알리고 구조를 차분히 기다려요.',
        sourceQuote: QUOTES.trapped,
      },
      0.81,
    ),
    quake(
      {
        type: 'MULTIPLE_CHOICE',
        question: '흔들림이 멈춘 뒤 건물 밖으로 나갈 때 무엇을 이용해요?',
        options: ['엘리베이터', '계단', '에스컬레이터'],
        answer: ['계단'],
        explanation: '엘리베이터는 멈출 수 있어서 계단으로 나가요.',
        sourceQuote: QUOTES.stairs,
      },
      0.78,
    ),
    quake(
      {
        type: 'MULTIPLE_CHOICE',
        question: '건물 밖으로 나오면 어디로 가야 할까요?',
        options: ['건물 바로 옆', '넓은 빈터', '담장 밑'],
        answer: ['넓은 빈터'],
        explanation: '건물과 담장에서 떨어진 넓은 곳이 안전해요.',
        sourceQuote: QUOTES.open,
      },
      0.75,
    ),
  ],
  ORDERING: [
    quake(
      {
        type: 'ORDERING',
        question: '엘리베이터 안에서 지진이 났을 때 할 일을 차례로 골라요.',
        options: [
          '모든 층 버튼 누르기',
          '먼저 열리는 층에서 내리기',
          '계단으로 대피하기',
        ],
        answer: [
          '모든 층 버튼 누르기',
          '먼저 열리는 층에서 내리기',
          '계단으로 대피하기',
        ],
        explanation: '버튼을 눌러 가까운 층에서 내린 뒤 계단으로 가요.',
        sourceQuote: QUOTES.elevator,
      },
      0.8,
    ),
    quake(
      {
        type: 'ORDERING',
        question: '흔들림이 멈춘 뒤 할 일을 차례로 골라요.',
        options: [
          '계단으로 내려가기',
          '건물 밖으로 나가기',
          '넓은 곳으로 가기',
        ],
        answer: ['계단으로 내려가기', '건물 밖으로 나가기', '넓은 곳으로 가기'],
        explanation: '계단으로 나가서 넓은 곳으로 피해요.',
        sourceQuote: `${QUOTES.stairs}\n${QUOTES.open}`,
      },
      0.74,
    ),
  ],
}

const KNOWN_QUOTE_TEXT = Object.values(QUOTES).map(normalize).join('')

// 섹션 code 별 추천 주제(행동요령 원문 소제목). backend AdminTopicSuggestionCatalog 를 줄여 흉내 낸다.
const TOPIC_CATALOG: Record<string, { topic: string; sourceId: string }[]> = {
  EARTHQUAKE: [
    { topic: '지진 - 엘리베이터에 있을 경우', sourceId: 'earthquake.md' },
    { topic: '지진으로 흔들릴 때는?', sourceId: 'earthquake.md' },
    { topic: '지진 - 건물 밖으로 나왔을 때는?', sourceId: 'earthquake.md' },
    { topic: '지진 - 지하철에 있을 경우', sourceId: 'earthquake.md' },
    { topic: '지진 - 학교에 있을 경우', sourceId: 'earthquake.md' },
    { topic: '지진 - 흔들림이 멈췄을 때는?', sourceId: 'earthquake.md' },
    { topic: '지진 - 산이나 바다에 있을 경우', sourceId: 'earthquake.md' },
    { topic: '지진 - 대피 후 확인할 일', sourceId: 'earthquake.md' },
    { topic: '지진 - 백화점이나 마트에 있을 경우', sourceId: 'earthquake.md' },
    { topic: '지진 - 운전 중일 경우', sourceId: 'earthquake.md' },
  ],
  WATER: [
    { topic: '호우 - 집 안에 있을 경우', sourceId: 'heavy-rain.md' },
    { topic: '호우 - 밖에 있을 경우', sourceId: 'heavy-rain.md' },
    { topic: '홍수 - 물이 차오를 때는?', sourceId: 'flood.md' },
    { topic: '태풍 - 바람이 셀 때는?', sourceId: 'typhoon.md' },
    { topic: '산사태 - 산 가까이 있을 경우', sourceId: 'landslide.md' },
  ],
  FIRE: [
    { topic: '화재 - 불이 났을 때는?', sourceId: 'fire.md' },
    { topic: '화재 - 연기가 날 때는?', sourceId: 'fire.md' },
    { topic: '화재 - 옷에 불이 붙었을 때는?', sourceId: 'fire.md' },
  ],
  HEAT: [
    { topic: '폭염 - 밖에 있을 경우', sourceId: 'heat-wave.md' },
    { topic: '폭염 - 몸이 이상할 때는?', sourceId: 'heat-wave.md' },
  ],
}

// 같은 개발 서버에서 "더 만들기"를 누르면 다른 문제가 나오게 유형마다 꺼낸 위치를 기억한다.
const nextIndex: Record<AdminQuestionType, number> = {
  OX: 0,
  MULTIPLE_CHOICE: 0,
  ORDERING: 0,
}

export function resetMockAdminTraining(): void {
  nextIndex.OX = 0
  nextIndex.MULTIPLE_CHOICE = 0
  nextIndex.ORDERING = 0
}

function normalize(text: string): string {
  return text.normalize('NFC').replace(/\s+/gu, '')
}

const FORBIDDEN = /[·ㆍ•‧・—―]/u
const length = (text: string) => [...text].length

async function readBody<T>(request: Request): Promise<Partial<T> | null> {
  try {
    const raw: unknown = await request.json()
    return typeof raw === 'object' && raw !== null ? (raw as Partial<T>) : null
  } catch {
    return null
  }
}

function invalidInput(errors: FieldError[] = []) {
  return problem(400, 'INVALID_INPUT', '입력값이 올바르지 않아요.', { errors })
}

function sectionNotFound() {
  return problem(404, 'SECTION_NOT_FOUND', '훈련 섹션을 찾을 수 없어요.')
}

function take(type: AdminQuestionType, count: number): PoolItem[] {
  const pool = POOL[type]
  const picked: PoolItem[] = []
  for (let i = 0; i < count; i += 1) {
    picked.push(pool[(nextIndex[type] + i) % pool.length])
  }
  nextIndex[type] = (nextIndex[type] + count) % pool.length
  return picked
}

/** backend checkContent 와 출처 대조를 줄여 흉내 낸다. */
function checkQuestion(
  q: Partial<AdminQuestionRequest>,
): RejectionReason | null {
  const { type, question, options, answer, explanation, sourceQuote } = q
  if (
    !type ||
    !question?.trim() ||
    !explanation?.trim() ||
    !Array.isArray(options) ||
    !Array.isArray(answer) ||
    options.length === 0 ||
    options.some((o) => !o?.trim()) ||
    new Set(options).size !== options.length
  ) {
    return 'INVALID_FORMAT'
  }
  const formatOk =
    type === 'OX'
      ? options.join() === 'O,X' &&
        answer.length === 1 &&
        options.includes(answer[0])
      : type === 'MULTIPLE_CHOICE'
        ? options.length === 3 &&
          answer.length === 1 &&
          options.includes(answer[0])
        : (options.length === 3 || options.length === 4) &&
          answer.length === options.length &&
          answer.every((a) => options.includes(a))
  if (!formatOk) return 'INVALID_FORMAT'
  if ([question, explanation, ...options].some((t) => FORBIDDEN.test(t))) {
    return 'FORBIDDEN_CHARACTER'
  }
  if (!/\p{Script=Hangul}/u.test(question)) return 'NO_HANGUL'
  if (
    length(question) > 50 ||
    length(explanation) > 50 ||
    options.some((o) => length(o) > 30)
  ) {
    return 'TOO_LONG'
  }
  const quotes = (sourceQuote ?? '').split('\n').filter((l) => l.trim())
  if (
    quotes.length === 0 ||
    !quotes.every((quote) => KNOWN_QUOTE_TEXT.includes(normalize(quote)))
  ) {
    return 'SOURCE_QUOTE_NOT_FOUND'
  }
  return null
}

export const adminTrainingHandlers: RequestHandler[] = [
  http.get(
    '/api/admin/training/sections/:sectionId/topic-suggestions',
    ({ request, params }) => {
      const auth = authenticateAdmin(request)
      if ('error' in auth) return auth.error
      const section = findAdminSection(Number(params.sectionId))
      if (!section) return sectionNotFound()
      const used = new Set(
        (section.lessons ?? []).map((lesson) => normalize(lesson.topic ?? '')),
      )
      const suggestions: AdminTopicSuggestion[] = (
        TOPIC_CATALOG[section.code ?? ''] ?? []
      ).map((entry) => ({ ...entry, used: used.has(normalize(entry.topic)) }))
      return HttpResponse.json(suggestions)
    },
  ),

  http.post('/api/admin/training/question-candidates', async ({ request }) => {
    const auth = authenticateAdmin(request)
    if ('error' in auth) return auth.error
    const body = await readBody<QuestionCandidateRequest>(request)
    const topic = body?.topic?.trim() ?? ''
    const counts = {
      OX: body?.oxCount ?? 0,
      MULTIPLE_CHOICE: body?.multipleChoiceCount ?? 0,
      ORDERING: body?.orderingCount ?? 0,
    }
    const total = counts.OX + counts.MULTIPLE_CHOICE + counts.ORDERING
    if (!topic || length(topic) > 200) {
      return invalidInput([
        { field: 'topic', message: '주제를 확인해 주세요.' },
      ])
    }
    if (
      Object.values(counts).some((n) => n < 0 || n > 4) ||
      total < 1 ||
      total > 6
    ) {
      return invalidInput()
    }

    await delay(GENERATION_DELAY_MS)

    // 5문제 이상 요청하면 객관식 하나가 검증에서 빠진다(빠진 문제 안내를 보기 위해).
    const rejections: CandidateRejection[] = []
    let multipleChoice = counts.MULTIPLE_CHOICE
    if (total >= 5 && multipleChoice > 0) {
      multipleChoice -= 1
      rejections.push({
        type: 'MULTIPLE_CHOICE',
        reason: 'SOURCE_QUOTE_NOT_FOUND',
      })
    }
    const candidates: QuestionCandidate[] = [
      ...take('OX', counts.OX),
      ...take('MULTIPLE_CHOICE', multipleChoice),
      ...take('ORDERING', counts.ORDERING),
    ].map((item) => ({
      ...item,
      sourceUri: `memory://action-guides/${item.sourceId}`,
    }))
    return HttpResponse.json({
      topic,
      requestedCount: total,
      generatedCount: candidates.length + rejections.length,
      rejectedCount: rejections.length,
      candidates,
      rejections,
    })
  }),

  http.post('/api/admin/training/lessons', async ({ request }) => {
    const auth = authenticateAdmin(request)
    if ('error' in auth) return auth.error
    const body = await readBody<AdminLessonCreateRequest>(request)
    const title = body?.title?.trim() ?? ''
    const topic = body?.topic?.trim() ?? ''
    const errors: FieldError[] = []
    if (!title || length(title) > 100) {
      errors.push({ field: 'title', message: '제목을 확인해 주세요.' })
    } else if (FORBIDDEN.test(title)) {
      errors.push({
        field: 'title',
        message: '제목에는 중간점이나 줄표를 쓸 수 없어요.',
      })
    }
    if (!topic || length(topic) > 200) {
      errors.push({ field: 'topic', message: '주제를 확인해 주세요.' })
    }
    const questions = body?.questions
    if (!Array.isArray(questions) || questions.length !== 4) {
      errors.push({ field: 'questions', message: '문제는 4개여야 해요.' })
    }
    if (typeof body?.sectionId !== 'number') {
      errors.push({ field: 'sectionId', message: '섹션을 골라 주세요.' })
    }
    if (errors.length > 0 || !Array.isArray(questions) || !body?.sectionId) {
      return invalidInput(errors)
    }

    const rejections: {
      index: number
      type: AdminQuestionType | null
      reason: RejectionReason
    }[] = []
    const seen = new Set<string>()
    questions.forEach((q, index) => {
      let reason = checkQuestion(q ?? {})
      // backend 처럼 검사를 통과한 문제끼리만 같은 문장인지 본다.
      if (!reason) {
        const key = normalize(q.question ?? '')
        if (seen.has(key)) reason = 'DUPLICATE'
        else seen.add(key)
      }
      if (reason) rejections.push({ index, type: q?.type ?? null, reason })
    })
    if (rejections.length > 0) {
      return problem(
        422,
        'INVALID_QUESTION',
        '검증을 통과하지 못한 문제가 있어요.',
        { rejections },
      )
    }

    const section = findAdminSection(body.sectionId)
    if (!section) return sectionNotFound()
    const lesson = addAdminLesson(section, { title, topic })
    return HttpResponse.json(
      {
        id: lesson.id,
        sectionId: section.id,
        step: lesson.step,
        title,
        topic,
        questionCount: questions.length,
      },
      { status: 201 },
    )
  }),
]
