import { describe, expect, it } from 'vitest'
import {
  completeLesson,
  fetchLesson,
  fetchTrainingSections,
} from '@/entities/training/api'
import { childToken, guardianToken } from '@/mocks/token'
import { getAccessToken, setAccessToken } from '@/shared/api/access-token'
import { ApiError, ErrorCode } from '@/shared/api/api-error'

async function errorOf(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  )
  expect(error).toBeInstanceOf(ApiError)
  return error as ApiError
}

describe('학습 API (TRAIN-01~03)', () => {
  it('아이 토큰을 Bearer 로 붙여 학습 섹션, 레슨 상세, 레슨 완료를 호출한다', async () => {
    setAccessToken(childToken())

    const sections = await fetchTrainingSections()
    expect(sections).toHaveLength(4)
    expect(sections[0]).toMatchObject({
      code: 'EARTHQUAKE',
      lessons: expect.arrayContaining([
        expect.objectContaining({ id: 2, status: 'AVAILABLE', isNew: false }),
      ]),
    })

    const lesson = await fetchLesson(2)
    expect(lesson).toMatchObject({ id: 2, sectionCode: 'EARTHQUAKE' })
    expect(lesson.questions).toHaveLength(4)

    const completed = await completeLesson(2, { wrongQuestionIds: [] })
    expect(completed).toMatchObject({
      lessonId: 2,
      alreadyCompleted: false,
      pointsEarned: 15,
      nextLessonId: 3,
    })
  })

  it('잠긴 레슨(403)과 없는 레슨(404)은 ApiError 로 던지고 토큰은 지우지 않는다', async () => {
    setAccessToken(childToken())

    const locked = await errorOf(fetchLesson(3))
    expect(locked).toMatchObject({
      kind: 'problem',
      status: 403,
      code: ErrorCode.LESSON_LOCKED,
    })

    const missing = await errorOf(fetchLesson(999))
    expect(missing).toMatchObject({
      kind: 'problem',
      status: 404,
      code: ErrorCode.LESSON_NOT_FOUND,
    })

    expect(getAccessToken()).not.toBeNull()
  })

  it('토큰이 없으면 401 UNAUTHORIZED, 보호자 토큰이면 403 FORBIDDEN 이다', async () => {
    const noToken = await errorOf(fetchTrainingSections())
    expect(noToken).toMatchObject({
      kind: 'problem',
      status: 401,
      code: ErrorCode.UNAUTHORIZED,
    })

    setAccessToken(guardianToken())
    const wrongRole = await errorOf(fetchTrainingSections())
    expect(wrongRole).toMatchObject({
      kind: 'problem',
      status: 403,
      code: ErrorCode.FORBIDDEN,
    })
    expect(getAccessToken()).not.toBeNull()
  })
})
