import { describe, expect, it } from 'vitest'
import { mockGuardian, mockSeedLinkCode } from '@/mocks/db'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { childToken, createMockToken, guardianToken } from '@/mocks/token'

// MSW 핸들러가 backend 인증 규칙(README "인증" 절)을 흉내 내는지 본다.
function call(
  method: string,
  path: string,
  { token, body }: { token?: string; body?: unknown } = {},
) {
  const headers = new Headers({ 'Content-Type': 'application/json' })
  if (token) headers.set('Authorization', `Bearer ${token}`)
  return fetch(new URL(path, window.location.origin), {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

async function codeOf(response: Response): Promise<string> {
  const body = (await response.json()) as { code: string }
  return body.code
}

describe('MSW 인증 핸들러', () => {
  it('/api/auth/** 에 토큰이 붙어 오면 401 UNAUTHORIZED 다', async () => {
    const response = await call('POST', '/api/auth/guardian/login', {
      token: guardianToken(),
      body: { loginId: mockGuardian.loginId, password: mockGuardian.password },
    })
    expect(response.status).toBe(401)
    expect(await codeOf(response)).toBe('UNAUTHORIZED')
  })

  it.each([
    ['/api/guardians/me', childToken, 'FORBIDDEN', 403],
    ['/api/children/me', guardianToken, 'FORBIDDEN', 403],
    ['/api/children/me/training/sections', guardianToken, 'FORBIDDEN', 403],
    ['/api/children/me/badges', guardianToken, 'FORBIDDEN', 403],
    ['/api/children/me/shelters', guardianToken, 'FORBIDDEN', 403],
    ['/api/guardians/me', () => undefined, 'UNAUTHORIZED', 401],
    [
      '/api/children/me/training/sections',
      () => undefined,
      'UNAUTHORIZED',
      401,
    ],
    ['/api/children/me/badges', () => undefined, 'UNAUTHORIZED', 401],
    ['/api/children/me/shelters', () => undefined, 'UNAUTHORIZED', 401],
    ['/api/regions', () => undefined, 'UNAUTHORIZED', 401],
    [
      '/api/children/me',
      () =>
        createMockToken({ sub: '10', role: 'CHILD' }, { expiresInSeconds: -1 }),
      'UNAUTHORIZED',
      401,
    ],
  ])('%s 는 맞지 않는 토큰에 %s 를 준다', async (path, token, code, status) => {
    const response = await call('GET', path, { token: token() })
    expect(response.status).toBe(status)
    expect(await codeOf(response)).toBe(code)
  })

  it('아이 토큰으로 내 정보를 본다', async () => {
    const response = await call('GET', '/api/children/me', {
      token: childToken(10),
    })
    await expect(response.json()).resolves.toEqual({
      id: 10,
      name: '김아이',
      regionName: '대구광역시 북구',
      totalPoints: 0,
      level: 1,
      levelTitle: '새싹 대원',
    })
  })

  it('지역이 없는 아이의 내 정보는 regionName 키를 null 로 보낸다', async () => {
    const response = await call('GET', '/api/children/me', {
      token: childToken(11),
    })
    const body = (await response.json()) as Record<string, unknown>
    expect(body).toHaveProperty('regionName', null)
  })

  it('보호자 토큰으로 내 정보를 본다', async () => {
    const response = await call('GET', '/api/guardians/me', {
      token: guardianToken(1),
    })
    await expect(response.json()).resolves.toEqual({
      id: 1,
      loginId: mockGuardian.loginId,
      name: mockGuardian.name,
    })
  })

  it('연결 코드는 한 번만 쓸 수 있다', async () => {
    const login = () =>
      call('POST', '/api/auth/child/login', {
        body: { linkCode: mockSeedLinkCode },
      })
    expect((await login()).status).toBe(200)
    const again = await login()
    expect(again.status).toBe(401)
    expect(await codeOf(again)).toBe('INVALID_LINK_CODE')
  })

  it('재발급하면 이전 코드는 바로 못 쓴다', async () => {
    const reissued = await call(
      'POST',
      '/api/guardians/me/children/10/link-code',
      { token: guardianToken(1) },
    )
    expect(reissued.status).toBe(200)
    const old = await call('POST', '/api/auth/child/login', {
      body: { linkCode: mockSeedLinkCode },
    })
    expect(await codeOf(old)).toBe('INVALID_LINK_CODE')
  })

  it('다른 보호자의 아이 코드는 받을 수 없다(CHILD_NOT_FOUND)', async () => {
    // 새로 가입한 보호자는 id 2 를 받는다.
    await call('POST', '/api/auth/guardian/signup', {
      body: { loginId: 'other1', password: 'x'.repeat(8), name: '다른보호' },
    })
    const other = await call(
      'POST',
      '/api/guardians/me/children/10/link-code',
      { token: guardianToken(2) },
    )
    expect(other.status).toBe(404)
    expect(await codeOf(other)).toBe('CHILD_NOT_FOUND')
  })

  it('지역 목록 밖의 지역으로 아이를 등록하면 INVALID_INPUT 이다', async () => {
    const response = await call('POST', '/api/guardians/me/children', {
      token: guardianToken(1),
      body: { name: '새아이', regionName: '없는시 없는구' },
    })
    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({
      code: 'INVALID_INPUT',
      errors: [{ field: 'regionName' }],
    })
  })

  it('empty 시나리오는 지역과 학습 섹션 목록이 비어 있고 인증 규칙은 그대로다', async () => {
    server.use(...scenarios.empty)
    const listed = await call('GET', '/api/regions', {
      token: guardianToken(1),
    })
    await expect(listed.json()).resolves.toEqual([])
    expect((await call('GET', '/api/regions')).status).toBe(401)

    const sections = await call('GET', '/api/children/me/training/sections', {
      token: childToken(10),
    })
    await expect(sections.json()).resolves.toEqual([])
    expect(
      (await call('GET', '/api/children/me/training/sections')).status,
    ).toBe(401)

    const shelters = await call('GET', '/api/children/me/shelters', {
      token: childToken(10),
    })
    await expect(shelters.json()).resolves.toEqual([])
    expect((await call('GET', '/api/children/me/shelters')).status).toBe(401)
  })
})
