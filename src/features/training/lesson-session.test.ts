import { describe, expect, it } from 'vitest'
import {
  currentQuestion,
  isCorrect,
  isFinished,
  isRetry,
  sessionReducer,
  startSession,
} from '@/features/training/lesson-session'
import type { Question } from '@/features/training/types'

const ox: Question = {
  id: 1,
  questionOrder: 1,
  type: 'OX',
  question: '지진이 나면 엘리베이터를 타요.',
  options: ['O', 'X'],
  answer: ['X'],
  explanation: '엘리베이터가 멈출 수 있어 계단으로 가요.',
}

const ordering: Question = {
  id: 2,
  questionOrder: 2,
  type: 'ORDERING',
  question: '순서를 맞춰 보세요.',
  options: ['나가요', '숨어요'],
  answer: ['숨어요', '나가요'],
  explanation: '먼저 몸을 지켜요.',
}

describe('lesson-session', () => {
  it('순서 맞추기는 순서까지 같아야 정답이다', () => {
    expect(isCorrect(ordering, ['숨어요', '나가요'])).toBe(true)
    expect(isCorrect(ordering, ['나가요', '숨어요'])).toBe(false)
    expect(isCorrect(ordering, ['숨어요'])).toBe(false)
  })

  it('모두 맞히면 처음 틀린 문제 없이 끝난다', () => {
    let s = startSession([ordering, ox])
    expect(currentQuestion(s)?.id).toBe(1)
    s = sessionReducer(s, { type: 'answer', picked: ['X'] })
    s = sessionReducer(s, { type: 'next' })
    s = sessionReducer(s, { type: 'answer', picked: ['숨어요', '나가요'] })
    s = sessionReducer(s, { type: 'next' })
    expect(isFinished(s)).toBe(true)
    expect(s.firstWrongIds).toEqual([])
  })

  it('틀린 문제는 끝에 다시 나오고, 처음 틀린 것만 기록한다', () => {
    let s = startSession([ox, ordering])
    s = sessionReducer(s, { type: 'answer', picked: ['O'] })
    s = sessionReducer(s, { type: 'next' })
    s = sessionReducer(s, { type: 'answer', picked: ['숨어요', '나가요'] })
    s = sessionReducer(s, { type: 'next' })

    expect(isFinished(s)).toBe(false)
    expect(isRetry(s)).toBe(true)
    expect(currentQuestion(s)?.id).toBe(1)

    // 다시 풀 때 또 틀려도 처음 틀린 기록은 한 번만
    s = sessionReducer(s, { type: 'answer', picked: ['O'] })
    s = sessionReducer(s, { type: 'next' })
    s = sessionReducer(s, { type: 'answer', picked: ['X'] })
    s = sessionReducer(s, { type: 'next' })

    expect(isFinished(s)).toBe(true)
    expect(s.firstWrongIds).toEqual([1])
  })

  it('답하기 전에는 다음으로 넘어가지 않는다', () => {
    const s = startSession([ox])
    expect(sessionReducer(s, { type: 'next' })).toBe(s)
  })
})
