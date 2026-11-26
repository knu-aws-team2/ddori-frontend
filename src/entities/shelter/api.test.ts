import { describe, expect, it } from 'vitest'
import { fetchChildShelters } from '@/entities/shelter/api'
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

describe('대피소 API (SHELTER-01)', () => {
  it('대구광역시 북구 아이 토큰으로 대피소 목록을 이름 순서대로 조회한다', async () => {
    setAccessToken(childToken(10))

    const shelters = await fetchChildShelters()
    expect(shelters.length).toBeGreaterThanOrEqual(3)
    expect(shelters[0]).toMatchObject({
      name: '경진초등학교',
      type: '운동장',
    })
  })

  it('지역이 없는 아이는 빈 목록을 받는다', async () => {
    setAccessToken(childToken(11))

    await expect(fetchChildShelters()).resolves.toEqual([])
  })

  it('토큰이 없으면 401, 보호자 토큰이면 403 이다', async () => {
    const noToken = await errorOf(fetchChildShelters())
    expect(noToken).toMatchObject({
      kind: 'problem',
      status: 401,
      code: ErrorCode.UNAUTHORIZED,
    })

    setAccessToken(guardianToken())
    const wrongRole = await errorOf(fetchChildShelters())
    expect(wrongRole).toMatchObject({
      kind: 'problem',
      status: 403,
      code: ErrorCode.FORBIDDEN,
    })
  })
})
