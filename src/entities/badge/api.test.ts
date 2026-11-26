import { describe, expect, it } from 'vitest'
import { fetchChildBadges } from '@/entities/badge/api'
import { childToken, guardianToken } from '@/mocks/token'
import { setAccessToken } from '@/shared/api/access-token'
import { ApiError, ErrorCode } from '@/shared/api/api-error'

async function errorOf(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  )
  expect(error).toBeInstanceOf(ApiError)
  return error as ApiError
}

describe('배지 API (BADGE-01)', () => {
  it('아이 토큰으로 내 배지 목록과 진행도를 조회한다', async () => {
    setAccessToken(childToken())

    const badges = await fetchChildBadges()
    expect(badges).toHaveLength(5)
    expect(badges[0]).toMatchObject({
      code: 'FIRST_TRAINING',
      sectionCode: null,
      earned: true,
    })
    expect(badges.find((b) => b.code === 'EARTHQUAKE_MASTER')).toMatchObject({
      sectionCode: 'EARTHQUAKE',
      requiredLessonCount: 3,
      currentLessonCount: 1,
      earned: false,
    })
  })

  it('토큰이 없으면 401, 보호자 토큰이면 403 이다', async () => {
    const noToken = await errorOf(fetchChildBadges())
    expect(noToken).toMatchObject({
      kind: 'problem',
      status: 401,
      code: ErrorCode.UNAUTHORIZED,
    })

    setAccessToken(guardianToken())
    const wrongRole = await errorOf(fetchChildBadges())
    expect(wrongRole).toMatchObject({
      kind: 'problem',
      status: 403,
      code: ErrorCode.FORBIDDEN,
    })
  })
})
