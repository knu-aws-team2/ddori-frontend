import { describe, expect, it } from 'vitest'
import {
  fetchChildShelters,
  fetchGuardianChildShelters,
  shelterKeys,
} from '@/entities/shelter/api'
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

  it('보호자 토큰으로 내 아이 지역의 대피소를 아이용과 같은 모양으로 조회한다', async () => {
    setAccessToken(childToken(10))
    const forChild = await fetchChildShelters()

    setAccessToken(guardianToken())
    await expect(fetchGuardianChildShelters(10)).resolves.toEqual(forChild)
    // 지역이 없는 아이는 빈 목록이다.
    await expect(fetchGuardianChildShelters(11)).resolves.toEqual([])
  })

  it('남의 아이나 없는 아이는 404 CHILD_NOT_FOUND, 아이 토큰이면 403 이다', async () => {
    setAccessToken(guardianToken())
    const notMine = await errorOf(fetchGuardianChildShelters(999))
    expect(notMine).toMatchObject({
      kind: 'problem',
      status: 404,
      code: ErrorCode.CHILD_NOT_FOUND,
    })

    setAccessToken(childToken(10))
    const wrongRole = await errorOf(fetchGuardianChildShelters(10))
    expect(wrongRole).toMatchObject({
      kind: 'problem',
      status: 403,
      code: ErrorCode.FORBIDDEN,
    })
  })

  it('보호자용 쿼리 키는 아이마다 다르고 아이용 키와 섞이지 않는다', () => {
    expect(shelterKeys.guardianChildList(10)).not.toEqual(
      shelterKeys.guardianChildList(11),
    )
    expect(shelterKeys.guardianChildList(10)).not.toEqual(
      shelterKeys.childList(),
    )
  })
})
