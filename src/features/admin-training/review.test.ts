import { describe, expect, it } from 'vitest'
import type {
  QuestionCandidate,
  QuestionCandidateResponse,
} from '@/entities/admin/api'
import {
  acceptedCandidates,
  canChangeCount,
  hasDraftErrors,
  initialReviewState,
  type QuestionDraft,
  readSaveRejections,
  reviewReducer,
  type ReviewState,
  shuffleForPreview,
  summarizeRejections,
  titleFromTopic,
  toDraft,
  toLessonRequest,
  trimDraft,
  validateDraft,
  validateTitle,
  validateTopic,
} from '@/features/admin-training/review'
import { ApiError, toApiError } from '@/shared/api/api-error'

const ox = (question: string): QuestionCandidate => ({
  type: 'OX',
  question,
  options: ['O', 'X'],
  answer: ['X'],
  explanation: '엘리베이터는 멈출 수 있어요.',
  sourceId: 'earthquake.md',
  sourceUri: 'memory://earthquake.md',
  sourceQuote: '지진이 발생하면 엘리베이터를 이용하지 말고 계단을 이용합니다.',
  relevanceScore: 0.86,
})

function response(
  candidates: QuestionCandidate[],
  extra: Partial<QuestionCandidateResponse> = {},
): QuestionCandidateResponse {
  return {
    topic: '지진',
    requestedCount: candidates.length,
    generatedCount: candidates.length,
    rejectedCount: 0,
    candidates,
    rejections: [],
    ...extra,
  }
}

function withCandidates(...questions: string[]): ReviewState {
  return reviewReducer(initialReviewState, {
    type: 'add',
    response: response(questions.map(ox)),
  })
}

const choiceDraft: QuestionDraft = {
  type: 'MULTIPLE_CHOICE',
  question: '엘리베이터에 갇히면 어떻게 해요?',
  options: ['문을 차요', '인터폰으로 알려요', '천장으로 가요'],
  answer: ['인터폰으로 알려요'],
  explanation: '인터폰으로 알리고 기다려요.',
  sourceId: 'earthquake.md',
  sourceQuote: '엘리베이터에 갇혔을 때는 인터폰으로 구조를 요청합니다.',
}

describe('validateDraft', () => {
  it('올바른 문제는 오류가 없다', () => {
    expect(hasDraftErrors(validateDraft(choiceDraft))).toBe(false)
  })

  it('backend 와 같이 빈 칸, 금지 문자, 한글 없음, 글자 수를 막는다', () => {
    expect(validateDraft({ ...choiceDraft, question: ' ' }).question).toBe(
      '문제를 입력해 주세요.',
    )
    expect(
      validateDraft({ ...choiceDraft, question: '불·연기 대피는?' }).question,
    ).toBe('중간점이나 줄표는 쓸 수 없어요.')
    expect(validateDraft({ ...choiceDraft, question: 'OK?' }).question).toBe(
      '문제에 한글이 있어야 해요.',
    )
    expect(
      validateDraft({ ...choiceDraft, question: '가'.repeat(51) }).question,
    ).toBe('문제는 50자까지 쓸 수 있어요.')
    expect(
      validateDraft({ ...choiceDraft, explanation: '나'.repeat(51) })
        .explanation,
    ).toBe('해설은 50자까지 쓸 수 있어요.')
    const longOption = validateDraft({
      ...choiceDraft,
      options: ['가'.repeat(31), '인터폰으로 알려요', '천장으로 가요'],
    })
    expect(longOption.options).toEqual([
      '보기는 30자까지 쓸 수 있어요.',
      undefined,
      undefined,
    ])
  })

  it('글자 수는 코드 포인트로 센다', () => {
    // 이모지는 UTF-16 으로 2칸이지만 한 글자다.
    const question = `한${'😀'.repeat(49)}`
    expect(validateDraft({ ...choiceDraft, question }).question).toBeUndefined()
  })

  it('겹치는 보기, 정답 없음, 다른 후보와 같은 문제를 막는다', () => {
    expect(
      validateDraft({ ...choiceDraft, options: ['가요', '가요', '와요'] })
        .choices,
    ).toBe('보기가 서로 달라야 해요.')
    expect(validateDraft({ ...choiceDraft, answer: [] }).choices).toBe(
      '정답을 하나 골라 주세요.',
    )
    expect(
      validateDraft(choiceDraft, ['엘리베이터에 갇히면  어떻게 해요?'])
        .question,
    ).toBe('다른 후보와 같은 문제예요.')
  })

  it('trimDraft 는 앞뒤 공백을 지우고, 순서 맞추기 정답을 보기 순서로 맞춘다', () => {
    const trimmed = trimDraft({
      ...choiceDraft,
      type: 'ORDERING',
      question: '  차례로 골라요  ',
      options: [' 버튼 누르기', '내리기 ', '계단 가기'],
      answer: ['old'],
    })
    expect(trimmed.question).toBe('차례로 골라요')
    expect(trimmed.options).toEqual(['버튼 누르기', '내리기', '계단 가기'])
    expect(trimmed.answer).toEqual(trimmed.options)
  })
})

describe('레슨 주제와 제목', () => {
  it('주제는 비울 수 없고 200자까지다', () => {
    expect(validateTopic('  ')).toBe('레슨 주제를 입력해 주세요.')
    expect(validateTopic('가'.repeat(201))).toBe(
      '레슨 주제는 200자까지 쓸 수 있어요.',
    )
    expect(validateTopic('지진 - 학교')).toBeNull()
  })

  it('제목은 중간점과 줄표를 쓸 수 없고 100자까지다', () => {
    expect(validateTitle('')).toBe('레슨 제목을 입력해 주세요.')
    expect(validateTitle('불—연기')).toBe(
      '제목에는 중간점이나 줄표를 쓸 수 없어요.',
    )
    expect(validateTitle('가'.repeat(101))).toBe(
      '레슨 제목은 100자까지 쓸 수 있어요.',
    )
    expect(validateTitle('엘리베이터에 있을 때')).toBeNull()
  })

  it('추천 주제에서 재난 이름을 뺀 제목 초안을 만든다', () => {
    expect(titleFromTopic('지진 - 엘리베이터에 있을 경우')).toBe(
      '엘리베이터에 있을 경우',
    )
    expect(titleFromTopic('지진으로 흔들릴 때는?')).toBe(
      '지진으로 흔들릴 때는?',
    )
    expect(titleFromTopic('불·연기')).toBe('불연기')
  })
})

describe('canChangeCount', () => {
  const counts = { OX: 4, MULTIPLE_CHOICE: 2, ORDERING: 0 }
  it('유형마다 0~4, 합계 1~6 안에서만 바꿀 수 있다', () => {
    expect(canChangeCount(counts, 'OX', 1)).toBe(false)
    expect(canChangeCount(counts, 'ORDERING', -1)).toBe(false)
    expect(canChangeCount(counts, 'ORDERING', 1)).toBe(false)
    expect(canChangeCount(counts, 'OX', -1)).toBe(true)
    expect(
      canChangeCount({ OX: 1, MULTIPLE_CHOICE: 0, ORDERING: 0 }, 'OX', -1),
    ).toBe(false)
  })
})

describe('reviewReducer', () => {
  it('새 후보를 위에 붙이고, 이미 있는 문제와 값이 빠진 후보는 뺀다', () => {
    const first = withCandidates('엘리베이터를 타요.')
    const next = reviewReducer(first, {
      type: 'add',
      response: response(
        [
          ox('엘리베이터를  타요.'),
          ox('계단으로 가요.'),
          ox('계단으로 가요.'),
          { ...ox('빈 후보'), sourceQuote: undefined },
        ],
        {
          requestedCount: 5,
          rejections: [{ type: 'OX', reason: 'TOO_LONG' }],
        },
      ),
    })
    expect(next.candidates.map((c) => c.draft.question)).toEqual([
      '계단으로 가요.',
      '엘리베이터를 타요.',
    ])
    expect(next.lastBatch).toEqual({
      requested: 5,
      added: 1,
      duplicates: 2,
      incomplete: 1,
      rejections: [{ type: 'OX', reason: 'TOO_LONG' }],
    })
    expect(new Set(next.candidates.map((c) => c.key)).size).toBe(2)
  })

  it('4개까지만 수락하고, 수락 취소와 버리기를 하면 자리가 빈다', () => {
    let state = withCandidates('일 번', '이 번', '삼 번', '사 번', '오 번')
    const keys = state.candidates.map((c) => c.key)
    for (const key of keys)
      state = reviewReducer(state, { type: 'accept', key })
    expect(state.accepted).toEqual(keys.slice(0, 4))

    state = reviewReducer(state, { type: 'unaccept', key: keys[1] })
    expect(state.accepted).toEqual([keys[0], keys[2], keys[3]])

    state = reviewReducer(state, { type: 'discard', key: keys[2] })
    expect(state.accepted).toEqual([keys[0], keys[3]])
    expect(state.candidates).toHaveLength(4)
  })

  it('버린 후보를 되돌리면 원래 자리와 수락 순서로 돌아간다', () => {
    let state = withCandidates('일 번', '이 번', '삼 번')
    const [a, b, c] = state.candidates.map((x) => x.key)
    state = reviewReducer(state, { type: 'accept', key: a })
    state = reviewReducer(state, { type: 'accept', key: b })
    state = reviewReducer(state, { type: 'accept', key: c })
    state = reviewReducer(state, { type: 'discard', key: b })
    state = reviewReducer(state, { type: 'undoDiscard' })
    expect(state.candidates.map((x) => x.key)).toEqual([a, b, c])
    expect(state.accepted).toEqual([a, b, c])
    expect(state.lastDiscarded).toBeNull()
  })

  it('저장 실패의 index 를 수락 순서로 읽어 해당 후보에 표시하고, 고치면 지운다', () => {
    let state = withCandidates('일 번', '이 번', '삼 번', '사 번')
    const keys = state.candidates.map((c) => c.key).reverse()
    for (const key of keys)
      state = reviewReducer(state, { type: 'accept', key })
    state = reviewReducer(state, {
      type: 'saveRejected',
      rejections: [
        { index: 1, reason: 'SOURCE_QUOTE_NOT_FOUND' },
        { index: 9, reason: 'DUPLICATE' },
      ],
    })
    const rejected = acceptedCandidates(state)[1]
    expect(rejected.saveRejection).toEqual({ reason: 'SOURCE_QUOTE_NOT_FOUND' })
    expect(
      state.candidates.filter((c) => c.saveRejection !== null),
    ).toHaveLength(1)

    state = reviewReducer(state, {
      type: 'update',
      key: rejected.key,
      draft: { ...rejected.draft, question: '고친 문제' },
    })
    const updated = state.candidates.find((c) => c.key === rejected.key)!
    expect(updated.saveRejection).toBeNull()
    expect(updated.edited).toBe(true)
  })
})

describe('서버 값 읽기와 요청 만들기', () => {
  it('INVALID_QUESTION 본문의 rejections 를 읽고, 모양이 다른 값은 건너뛴다', () => {
    const error = toApiError(422, {
      code: 'INVALID_QUESTION',
      rejections: [
        { index: 1, type: 'OX', reason: 'SOURCE_QUOTE_NOT_FOUND' },
        { index: '2', reason: 'TOO_LONG' },
        { index: 3, reason: 'NEW_REASON' },
        null,
      ],
    })
    expect(readSaveRejections(error)).toEqual([
      { index: 1, reason: 'SOURCE_QUOTE_NOT_FOUND' },
      { index: 3, reason: null },
    ])
    expect(readSaveRejections(new ApiError({ kind: 'network' }))).toEqual([])
    expect(readSaveRejections(new Error('x'))).toEqual([])
  })

  it('빠진 문제를 유형과 이유별로 묶는다', () => {
    expect(
      summarizeRejections([
        { type: 'MULTIPLE_CHOICE', reason: 'SOURCE_QUOTE_NOT_FOUND' },
        { type: 'MULTIPLE_CHOICE', reason: 'SOURCE_QUOTE_NOT_FOUND' },
        { type: null, reason: 'INVALID_FORMAT' },
      ]),
    ).toEqual([
      '객관식 2건: 근거 원문 문장을 찾지 못함',
      '유형 없음 1건: 문제 형식이 맞지 않음',
    ])
  })

  it('저장 요청은 수락 순서대로 문제를 담고 제목과 주제의 앞뒤 공백을 지운다', () => {
    let state = withCandidates('일 번', '이 번')
    const [a, b] = state.candidates.map((c) => c.key)
    state = reviewReducer(state, { type: 'accept', key: b })
    state = reviewReducer(state, { type: 'accept', key: a })
    const request = toLessonRequest(
      3,
      ' 제목 ',
      ' 주제 ',
      acceptedCandidates(state),
    )
    expect(request.sectionId).toBe(3)
    expect(request.title).toBe('제목')
    expect(request.topic).toBe('주제')
    expect(request.questions.map((q) => q.question)).toEqual(['이 번', '일 번'])
    expect(request.questions[0]).not.toHaveProperty('relevanceScore')
    expect(request.questions[0]).not.toHaveProperty('sourceUri')
  })

  it('순서 맞추기 후보는 보기를 정답 순서로 맞춰 받는다', () => {
    const draft = toDraft({
      ...ox('차례로 골라요'),
      type: 'ORDERING',
      options: ['나', '가', '다'],
      answer: ['가', '나', '다'],
    })
    expect(draft?.options).toEqual(['가', '나', '다'])
  })
})

describe('shuffleForPreview', () => {
  it('두 개 이상이면 정답 순서와 다르게 섞는다', () => {
    const items = ['가', '나', '다']
    // 항상 같은 자리를 고르게 해도 정답 순서 그대로 나오지 않는다.
    const shuffled = shuffleForPreview(items, () => 0.999)
    expect(shuffled).not.toEqual(items)
    expect([...shuffled].sort()).toEqual([...items].sort())
    expect(shuffleForPreview(['가'])).toEqual(['가'])
  })
})
