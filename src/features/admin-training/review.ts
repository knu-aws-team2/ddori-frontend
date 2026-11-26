import type {
  AdminLessonCreateRequest,
  AdminQuestionType,
  CandidateRejection,
  QuestionCandidate,
  QuestionCandidateResponse,
  RejectionReason,
} from '@/entities/admin/api'
import { isApiError } from '@/shared/api/api-error'

// 관리자 레슨 만들기와 문제 검수(SYSTEM-03)의 규칙과 검수 상태.
// 글자 수와 금지 문자 규칙은 backend QuestionCandidateValidator, AdminLessonCreateRequest 와 같게 맞춘다.
// 서버가 저장할 때 다시 검사하므로 여기서는 관리자가 고칠 때 바로 알려 주는 용도다.

/** 레슨 하나에 들어가는 문제 수. backend 는 정확히 4개만 받는다. */
export const LESSON_QUESTION_COUNT = 4
/** 후보 만들기 요청 범위: 유형마다 0~4개, 모두 합쳐 1~6개 (backend ai.quiz 기본값) */
export const MAX_PER_TYPE = 4
export const MIN_TOTAL = 1
export const MAX_TOTAL = 6

export const LIMITS = {
  question: 50,
  option: 30,
  explanation: 50,
  title: 100,
  topic: 200,
} as const

export const QUESTION_TYPES: readonly AdminQuestionType[] = [
  'OX',
  'MULTIPLE_CHOICE',
  'ORDERING',
]

export const TYPE_LABEL: Record<AdminQuestionType, string> = {
  OX: 'OX',
  MULTIPLE_CHOICE: '객관식',
  ORDERING: '순서 맞추기',
}

export const REJECTION_LABEL: Record<RejectionReason, string> = {
  INVALID_FORMAT: '문제 형식이 맞지 않음',
  FORBIDDEN_CHARACTER: '쓸 수 없는 문자(중간점, 줄표)가 있음',
  NO_HANGUL: '문제에 한글이 없음',
  TOO_LONG: '글자 수가 너무 김',
  SOURCE_QUOTE_NOT_FOUND: '근거 원문 문장을 찾지 못함',
  SOURCE_QUOTE_TOO_SHORT: '근거 문장이 너무 짧음',
  SOURCE_QUOTE_METADATA: '근거에 출처 정보가 섞임',
  MIXED_SOURCES: '근거가 여러 원문에 걸쳐 있음',
  SOURCE_UNKNOWN: '근거 원문 파일을 알 수 없음',
  DUPLICATE: '같은 문제가 이미 있음',
}

export function rejectionLabel(reason: RejectionReason | null | undefined) {
  return reason ? REJECTION_LABEL[reason] : '알 수 없는 이유'
}

/** 가운데점류, 불릿, 줄표. backend FORBIDDEN_CHARACTERS 와 같다. */
const FORBIDDEN_CHARACTERS = /[·ㆍ•‧・—―]/u
const HANGUL = /\p{Script=Hangul}/u

/** 글자 수. backend 처럼 코드 포인트로 센다. */
export function charCount(text: string): number {
  return [...text].length
}

/** NFC 로 맞추고 공백을 모두 지운다. backend normalizeForMatch 와 같다(중복 판정). */
export function normalizeForMatch(text: string): string {
  return text.normalize('NFC').replace(/\s+/gu, '')
}

export function hasForbiddenCharacter(text: string): boolean {
  return FORBIDDEN_CHARACTERS.test(text)
}

// ── 문제 ──

/** 검수 중인 문제 한 개. 저장 요청(AdminQuestionRequest)과 같은 값을 모두 채운 모양이다. */
export type QuestionDraft = {
  type: AdminQuestionType
  question: string
  /** 순서 맞추기는 올바른 순서(answer 와 같다) */
  options: string[]
  answer: string[]
  explanation: string
  sourceId: string
  /** 순서 맞추기는 1~3줄을 줄바꿈으로 이은 값. 고칠 수 없다 */
  sourceQuote: string
}

/** 후보 응답을 검수용 문제로 바꾼다. 필요한 값이 빠진 후보는 null 이다. */
export function toDraft(candidate: QuestionCandidate): QuestionDraft | null {
  const { type, question, options, answer, explanation, sourceId } = candidate
  const sourceQuote = candidate.sourceQuote
  if (
    !type ||
    !question ||
    !options?.length ||
    !answer?.length ||
    !explanation ||
    !sourceId ||
    !sourceQuote
  ) {
    return null
  }
  return {
    type,
    question,
    // 순서 맞추기 보기는 backend 가 정답 순서로 준다. 그래도 정답 순서로 맞춰 둔다.
    options: type === 'ORDERING' ? [...answer] : [...options],
    answer: [...answer],
    explanation,
    sourceId,
    sourceQuote,
  }
}

export function trimDraft(draft: QuestionDraft): QuestionDraft {
  const options = draft.options.map((o) => o.trim())
  const answer =
    draft.type === 'ORDERING' ? options : draft.answer.map((a) => a.trim())
  return {
    ...draft,
    question: draft.question.trim(),
    options,
    answer,
    explanation: draft.explanation.trim(),
  }
}

export type DraftErrors = {
  question?: string
  /** 보기 칸마다의 오류. 오류가 없는 칸은 undefined */
  options?: (string | undefined)[]
  /** 보기 전체에 대한 오류(정답 고르기, 겹치는 보기) */
  choices?: string
  explanation?: string
}

/** name 은 조사까지 붙인 이름이다(예: "문제는"). */
function textError(
  text: string,
  limit: number,
  emptyMessage: string,
  name: string,
): string | undefined {
  if (!text.trim()) return emptyMessage
  if (hasForbiddenCharacter(text)) return '중간점이나 줄표는 쓸 수 없어요.'
  if (charCount(text) > limit) return `${name} ${limit}자까지 쓸 수 있어요.`
  return undefined
}

/**
 * 고친 문제를 검사한다. 앞뒤 공백을 지운 값(trimDraft)을 넘긴다.
 * otherQuestions 는 다른 후보의 문제 문장이다. 같은 문장이면 저장에서 DUPLICATE 로 거절되므로 미리 막는다.
 */
export function validateDraft(
  draft: QuestionDraft,
  otherQuestions: readonly string[] = [],
): DraftErrors {
  const errors: DraftErrors = {}

  const question = textError(
    draft.question,
    LIMITS.question,
    '문제를 입력해 주세요.',
    '문제는',
  )
  if (question) errors.question = question
  else if (!HANGUL.test(draft.question))
    errors.question = '문제에 한글이 있어야 해요.'
  else {
    const normalized = normalizeForMatch(draft.question)
    if (otherQuestions.some((q) => normalizeForMatch(q) === normalized)) {
      errors.question = '다른 후보와 같은 문제예요.'
    }
  }

  if (draft.type !== 'OX') {
    const optionErrors = draft.options.map((option) =>
      textError(
        option,
        LIMITS.option,
        draft.type === 'ORDERING'
          ? '단계를 입력해 주세요.'
          : '보기를 입력해 주세요.',
        draft.type === 'ORDERING' ? '단계는' : '보기는',
      ),
    )
    if (optionErrors.some(Boolean)) errors.options = optionErrors
    else if (new Set(draft.options).size !== draft.options.length) {
      errors.choices =
        draft.type === 'ORDERING'
          ? '단계가 서로 달라야 해요.'
          : '보기가 서로 달라야 해요.'
    }
  }

  if (
    draft.type !== 'ORDERING' &&
    !(draft.answer.length === 1 && draft.options.includes(draft.answer[0]))
  ) {
    errors.choices ??= '정답을 하나 골라 주세요.'
  }

  const explanation = textError(
    draft.explanation,
    LIMITS.explanation,
    '해설을 입력해 주세요.',
    '해설은',
  )
  if (explanation) errors.explanation = explanation

  return errors
}

export function hasDraftErrors(errors: DraftErrors): boolean {
  return Boolean(
    errors.question ||
    errors.choices ||
    errors.explanation ||
    errors.options?.some(Boolean),
  )
}

// ── 레슨 주제, 제목, 문제 수 ──

export function validateTopic(topic: string): string | null {
  if (!topic.trim()) return '레슨 주제를 입력해 주세요.'
  if (charCount(topic.trim()) > LIMITS.topic)
    return `레슨 주제는 ${LIMITS.topic}자까지 쓸 수 있어요.`
  return null
}

export function validateTitle(title: string): string | null {
  if (!title.trim()) return '레슨 제목을 입력해 주세요.'
  if (hasForbiddenCharacter(title))
    return '제목에는 중간점이나 줄표를 쓸 수 없어요.'
  if (charCount(title.trim()) > LIMITS.title)
    return `레슨 제목은 ${LIMITS.title}자까지 쓸 수 있어요.`
  return null
}

/**
 * 추천 주제에서 제목 초안을 만든다. "지진 - 엘리베이터에 있을 경우" → "엘리베이터에 있을 경우".
 * 금지 문자는 빼고 100자로 자른다.
 */
export function titleFromTopic(topic: string): string {
  const parts = topic.split(' - ')
  const tail = parts[parts.length - 1] ?? topic
  return [...tail.replace(new RegExp(FORBIDDEN_CHARACTERS, 'gu'), '').trim()]
    .slice(0, LIMITS.title)
    .join('')
}

export type QuestionCounts = Record<AdminQuestionType, number>

export function totalCount(counts: QuestionCounts): number {
  return QUESTION_TYPES.reduce((sum, type) => sum + counts[type], 0)
}

/** 유형 하나를 delta 만큼 바꿀 수 있는지. 유형마다 0~4, 합계 1~6 */
export function canChangeCount(
  counts: QuestionCounts,
  type: AdminQuestionType,
  delta: 1 | -1,
): boolean {
  const next = counts[type] + delta
  const total = totalCount(counts) + delta
  return (
    next >= 0 &&
    next <= MAX_PER_TYPE &&
    total >= MIN_TOTAL &&
    total <= MAX_TOTAL
  )
}

// ── 후보 검수 상태 ──

export type ReviewCandidate = {
  /** 화면에서 쓰는 후보 번호. 서버 id 가 아니다 */
  key: number
  draft: QuestionDraft
  relevanceScore: number | null
  /** 관리자가 고친 문제면 true */
  edited: boolean
  /** 저장할 때 서버 검증(422 INVALID_QUESTION)에서 거절됐으면 그 이유. 이유를 모르면 reason 이 null 이다 */
  saveRejection: { reason: RejectionReason | null } | null
}

export type ReviewState = {
  candidates: ReviewCandidate[]
  /** 수락한 후보 key. 이 순서가 레슨 안 문제 순서다 */
  accepted: number[]
  nextKey: number
  /** 마지막으로 버린 후보. 되돌리기에 쓴다 */
  lastDiscarded: {
    candidate: ReviewCandidate
    index: number
    acceptedAt: number | null
  } | null
  /** 마지막 후보 만들기 결과 요약 */
  lastBatch: BatchSummary | null
}

export type BatchSummary = {
  requested: number
  added: number
  /** 이미 있는 후보와 같아서 뺀 수 */
  duplicates: number
  /** 필요한 값이 빠져서 뺀 수 */
  incomplete: number
  /** 서버 자동 검증에서 빠진 문제 */
  rejections: CandidateRejection[]
}

export const initialReviewState: ReviewState = {
  candidates: [],
  accepted: [],
  nextKey: 1,
  lastDiscarded: null,
  lastBatch: null,
}

export type NewCandidate = {
  draft: QuestionDraft
  relevanceScore: number | null
}

export type PreparedBatch = {
  fresh: NewCandidate[]
  /** 이미 있는 후보, 또는 같은 응답 안에서 겹쳐서 뺀 수 */
  duplicates: number
  /** 필요한 값이 빠져서 뺀 수 */
  incomplete: number
}

/** 새로 받은 후보에서 이미 있는 문제와 같은 것, 값이 빠진 것을 뺀다. */
export function prepareBatch(
  existing: readonly ReviewCandidate[],
  incoming: readonly QuestionCandidate[],
): PreparedBatch {
  const seen = new Set(existing.map((c) => normalizeForMatch(c.draft.question)))
  const fresh: NewCandidate[] = []
  let duplicates = 0
  let incomplete = 0
  for (const candidate of incoming) {
    const draft = toDraft(candidate)
    if (!draft) {
      incomplete += 1
      continue
    }
    const key = normalizeForMatch(draft.question)
    if (seen.has(key)) {
      duplicates += 1
      continue
    }
    seen.add(key)
    const score = candidate.relevanceScore
    fresh.push({
      draft,
      relevanceScore:
        typeof score === 'number' && Number.isFinite(score) ? score : null,
    })
  }
  return { fresh, duplicates, incomplete }
}

export type ReviewAction =
  | { type: 'add'; response: QuestionCandidateResponse }
  | { type: 'accept'; key: number }
  | { type: 'unaccept'; key: number }
  | { type: 'discard'; key: number }
  | { type: 'undoDiscard' }
  | { type: 'update'; key: number; draft: QuestionDraft }
  | {
      type: 'saveRejected'
      rejections: { index: number; reason: RejectionReason | null }[]
    }

function withCandidate(
  state: ReviewState,
  key: number,
  change: (candidate: ReviewCandidate) => ReviewCandidate,
): ReviewCandidate[] {
  return state.candidates.map((c) => (c.key === key ? change(c) : c))
}

export function reviewReducer(
  state: ReviewState,
  action: ReviewAction,
): ReviewState {
  switch (action.type) {
    case 'add': {
      // 응답을 기다리는 동안 관리자가 고친 후보와도 비교하도록 가장 최근 상태에서 거른다.
      const { response } = action
      const batch = prepareBatch(state.candidates, response.candidates ?? [])
      const added: ReviewCandidate[] = batch.fresh.map((c, i) => ({
        key: state.nextKey + i,
        draft: c.draft,
        relevanceScore: c.relevanceScore,
        edited: false,
        saveRejection: null,
      }))
      return {
        ...state,
        // 새로 만든 후보를 위에 둔다. 관리자가 방금 만든 것을 바로 보게 한다.
        candidates: [...added, ...state.candidates],
        nextKey: state.nextKey + added.length,
        lastDiscarded: null,
        lastBatch: {
          requested: response.requestedCount ?? 0,
          added: added.length,
          duplicates: batch.duplicates,
          incomplete: batch.incomplete,
          rejections: response.rejections ?? [],
        },
      }
    }
    case 'accept': {
      if (
        state.accepted.length >= LESSON_QUESTION_COUNT ||
        state.accepted.includes(action.key) ||
        !state.candidates.some((c) => c.key === action.key)
      ) {
        return state
      }
      return { ...state, accepted: [...state.accepted, action.key] }
    }
    case 'unaccept': {
      if (!state.accepted.includes(action.key)) return state
      return {
        ...state,
        accepted: state.accepted.filter((k) => k !== action.key),
        candidates: withCandidate(state, action.key, (c) => ({
          ...c,
          saveRejection: null,
        })),
      }
    }
    case 'discard': {
      const index = state.candidates.findIndex((c) => c.key === action.key)
      if (index < 0) return state
      const acceptedAt = state.accepted.indexOf(action.key)
      return {
        ...state,
        candidates: state.candidates.filter((c) => c.key !== action.key),
        accepted: state.accepted.filter((k) => k !== action.key),
        lastDiscarded: {
          candidate: state.candidates[index],
          index,
          acceptedAt: acceptedAt < 0 ? null : acceptedAt,
        },
      }
    }
    case 'undoDiscard': {
      const last = state.lastDiscarded
      if (!last) return state
      const candidates = [...state.candidates]
      candidates.splice(
        Math.min(last.index, candidates.length),
        0,
        last.candidate,
      )
      let accepted = state.accepted
      // 버리기 전에 수락한 문제였고 자리가 남아 있으면 원래 자리로 돌린다.
      if (last.acceptedAt !== null && accepted.length < LESSON_QUESTION_COUNT) {
        accepted = [...accepted]
        accepted.splice(
          Math.min(last.acceptedAt, accepted.length),
          0,
          last.candidate.key,
        )
      }
      return { ...state, candidates, accepted, lastDiscarded: null }
    }
    case 'update':
      return {
        ...state,
        candidates: withCandidate(state, action.key, (c) => ({
          ...c,
          draft: action.draft,
          edited: true,
          saveRejection: null,
        })),
      }
    case 'saveRejected': {
      const byKey = new Map<number, RejectionReason | null>()
      for (const { index, reason } of action.rejections) {
        const key = state.accepted[index]
        if (key !== undefined) byKey.set(key, reason)
      }
      return {
        ...state,
        candidates: state.candidates.map((c) => ({
          ...c,
          saveRejection: byKey.has(c.key)
            ? { reason: byKey.get(c.key) ?? null }
            : null,
        })),
      }
    }
  }
}

export function acceptedCandidates(state: ReviewState): ReviewCandidate[] {
  return state.accepted
    .map((key) => state.candidates.find((c) => c.key === key))
    .filter((c): c is ReviewCandidate => c !== undefined)
}

export function toLessonRequest(
  sectionId: number,
  title: string,
  topic: string,
  accepted: readonly ReviewCandidate[],
): AdminLessonCreateRequest {
  return {
    sectionId,
    title: title.trim(),
    topic: topic.trim(),
    questions: accepted.map(({ draft }) => ({
      type: draft.type,
      question: draft.question,
      options: draft.options,
      answer: draft.answer,
      explanation: draft.explanation,
      sourceId: draft.sourceId,
      sourceQuote: draft.sourceQuote,
    })),
  }
}

// ── 서버 응답 읽기 ──

const REASONS = new Set<string>(Object.keys(REJECTION_LABEL))

function isReason(value: unknown): value is RejectionReason {
  return typeof value === 'string' && REASONS.has(value)
}

/** 저장 실패(422 INVALID_QUESTION)의 rejections 를 읽는다. 모양이 다르면 빈 배열이다. */
export function readSaveRejections(
  error: unknown,
): { index: number; reason: RejectionReason | null }[] {
  if (!isApiError(error)) return []
  const list = error.body.rejections
  if (!Array.isArray(list)) return []
  const result: { index: number; reason: RejectionReason | null }[] = []
  for (const item of list) {
    if (typeof item !== 'object' || item === null) continue
    const { index, reason } = item as Record<string, unknown>
    if (typeof index !== 'number' || !Number.isInteger(index)) continue
    result.push({ index, reason: isReason(reason) ? reason : null })
  }
  return result
}

/** 후보 생성에서 빠진 문제를 "객관식 1건: 근거 원문 문장을 찾지 못함"처럼 묶는다. */
export function summarizeRejections(
  rejections: readonly CandidateRejection[],
): string[] {
  const counts = new Map<string, number>()
  for (const { type, reason } of rejections) {
    const label = `${type ? TYPE_LABEL[type] : '유형 없음'} __n__건: ${rejectionLabel(reason)}`
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  return [...counts].map(([label, n]) => label.replace('__n__', String(n)))
}

/** 근거 관련도(0~1)를 소수 둘째 자리까지. 점수가 없으면 null */
export function formatRelevance(score: number | null): string | null {
  return score === null ? null : score.toFixed(2)
}

/** 근거 원문 줄. 순서 맞추기는 인용 여러 줄이 줄바꿈으로 이어져 있다. */
export function quoteLines(sourceQuote: string): string[] {
  return sourceQuote
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean)
}

/**
 * 순서 맞추기 미리보기용으로 보기를 섞는다. 아이에게 줄 때 서버가 섞는 것과 같게 보이도록 한다.
 * 두 개 이상이면 정답 순서 그대로 나오지 않게 한다.
 */
export function shuffleForPreview<T>(
  items: readonly T[],
  random: () => number = Math.random,
): T[] {
  const result = [...items]
  if (result.length < 2) return result
  for (let attempt = 0; attempt < 5; attempt += 1) {
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1))
      ;[result[i], result[j]] = [result[j], result[i]]
    }
    if (result.some((item, i) => item !== items[i])) return result
  }
  // 섞어도 같은 순서만 나오면 한 칸씩 민다.
  return [...items.slice(1), items[0]]
}
