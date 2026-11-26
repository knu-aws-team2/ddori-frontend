import type { Question } from '@/entities/training/api'

/**
 * 레슨 한 번을 푸는 동안의 상태. 채점과 다시 풀기는 프론트엔드가 한다(TRAIN-02).
 * - 틀린 문제는 줄 끝에 다시 넣어 맞힐 때까지 반복한다.
 * - 처음 풀 때 틀린 문제 id는 완료 API에 보낸다.
 */
export type LessonSession = {
  queue: Question[]
  index: number
  /** 지금 문제에 낸 답. 답하기 전이면 null */
  picked: string[] | null
  correctIds: number[]
  firstWrongIds: number[]
  total: number
}

export type SessionAction =
  { type: 'answer'; picked: string[] } | { type: 'next' }

export function startSession(questions: Question[]): LessonSession {
  const queue = [...questions].sort(
    (a, b) => (a.questionOrder ?? 0) - (b.questionOrder ?? 0),
  )
  return {
    queue,
    index: 0,
    picked: null,
    correctIds: [],
    firstWrongIds: [],
    total: queue.length,
  }
}

export function isCorrect(question: Question, picked: string[]): boolean {
  const answer = question.answer ?? []
  return (
    picked.length === answer.length &&
    picked.every((value, i) => value === answer[i])
  )
}

export function currentQuestion(session: LessonSession): Question | null {
  return session.queue[session.index] ?? null
}

export function isFinished(session: LessonSession): boolean {
  return session.index >= session.queue.length
}

/** 지금 문제가 처음 푸는 게 아니라 다시 푸는 문제인지 */
export function isRetry(session: LessonSession): boolean {
  return session.index >= session.total
}

export function sessionReducer(
  session: LessonSession,
  action: SessionAction,
): LessonSession {
  const question = currentQuestion(session)
  if (!question) return session

  if (action.type === 'answer') {
    if (session.picked) return session
    const correct = isCorrect(question, action.picked)
    const firstTry = session.index < session.total
    const questionId = question.id
    return {
      ...session,
      picked: action.picked,
      correctIds:
        correct && questionId !== undefined
          ? [...session.correctIds, questionId]
          : session.correctIds,
      firstWrongIds:
        !correct && firstTry && questionId !== undefined
          ? [...session.firstWrongIds, questionId]
          : session.firstWrongIds,
      queue: correct ? session.queue : [...session.queue, question],
    }
  }

  if (!session.picked) return session
  return { ...session, index: session.index + 1, picked: null }
}
