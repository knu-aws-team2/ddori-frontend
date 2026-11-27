import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '@/mocks/node'
import { getAccessToken, setAccessToken } from '@/shared/api/access-token'
import { ApiError } from '@/shared/api/api-error'
import { apiClient, callApi } from '@/shared/api/client'

const me = () => callApi(() => apiClient.GET('/api/guardians/me'))
const login = () =>
  callApi(() =>
    apiClient.POST('/api/auth/guardian/login', {
      body: { loginId: 'guardian1', password: 'password123' },
    }),
  )

function problem(status: number, code: string, extra: object = {}) {
  return HttpResponse.json(
    { status, code, detail: '...', ...extra },
    { status },
  )
}

async function errorOf(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  )
  expect(error).toBeInstanceOf(ApiError)
  return error as ApiError
}

describe('API 클라이언트', () => {
  it('보호된 API 에는 저장한 토큰을 Bearer 로 붙인다', async () => {
    let authorization: string | null = null
    server.use(
      http.get('/api/guardians/me', ({ request }) => {
        authorization = request.headers.get('Authorization')
        return HttpResponse.json({
          id: 1,
          loginId: 'guardian1',
          name: '김보호',
        })
      }),
    )
    setAccessToken('token-1')
    await expect(me()).resolves.toEqual({
      id: 1,
      loginId: 'guardian1',
      name: '김보호',
    })
    expect(authorization).toBe('Bearer token-1')
  })

  it('요청에 직접 넣은 Authorization 은 미들웨어가 바꾸지 않는다', async () => {
    let authorization: string | null = null
    server.use(
      http.get('/api/guardians/me', ({ request }) => {
        authorization = request.headers.get('Authorization')
        return HttpResponse.json({ id: 1, loginId: 'g', name: '김보호' })
      }),
    )
    setAccessToken('token-A')
    await callApi(() =>
      apiClient.GET('/api/guardians/me', {
        headers: { Authorization: 'Bearer token-B' },
      }),
    )
    expect(authorization).toBe('Bearer token-B')
  })

  it('/api/auth/** 에는 토큰을 붙이지 않는다', async () => {
    let hasAuthorization = true
    server.use(
      http.post('/api/auth/guardian/login', ({ request }) => {
        hasAuthorization = request.headers.has('Authorization')
        return HttpResponse.json({ accessToken: 'new', expiresIn: 1 })
      }),
    )
    setAccessToken('token-1')
    await login()
    expect(hasAuthorization).toBe(false)
  })

  it('UNAUTHORIZED 를 받으면 요청에 쓴 토큰을 지운다', async () => {
    server.use(
      http.get('/api/guardians/me', () => problem(401, 'UNAUTHORIZED')),
    )
    setAccessToken('token-1')
    const error = await errorOf(me())
    expect(error.code).toBe('UNAUTHORIZED')
    expect(getAccessToken()).toBeNull()
  })

  it('요청 사이 다시 로그인해 토큰이 바뀌었으면 새 토큰은 지우지 않는다', async () => {
    server.use(
      http.get('/api/guardians/me', () => {
        setAccessToken('token-2')
        return problem(401, 'UNAUTHORIZED')
      }),
    )
    setAccessToken('token-1')
    await errorOf(me())
    expect(getAccessToken()).toBe('token-2')
  })

  it('FORBIDDEN 은 토큰을 지우지 않는다', async () => {
    server.use(http.get('/api/guardians/me', () => problem(403, 'FORBIDDEN')))
    setAccessToken('token-1')
    expect((await errorOf(me())).code).toBe('FORBIDDEN')
    expect(getAccessToken()).toBe('token-1')
  })

  it('INVALID_INPUT 은 필드마다 첫 번째 메시지만 남긴다', async () => {
    server.use(
      http.post('/api/auth/guardian/login', () =>
        problem(400, 'INVALID_INPUT', {
          errors: [
            { field: 'loginId', message: '첫 번째' },
            { field: 'loginId', message: '두 번째' },
            { field: 'password', message: '비밀번호' },
            { message: '필드 없음' },
          ],
        }),
      ),
    )
    const error = await errorOf(login())
    expect(error.kind).toBe('problem')
    expect(error.fieldErrors).toEqual({
      loginId: '첫 번째',
      password: '비밀번호',
    })
  })

  it('JSON 이 아닌 오류 응답은 unknown 이다', async () => {
    server.use(
      http.get(
        '/api/guardians/me',
        () => new HttpResponse('<html>Bad Gateway</html>', { status: 502 }),
      ),
    )
    const error = await errorOf(me())
    expect(error).toMatchObject({ kind: 'unknown', status: 502, code: null })
  })

  it('JSON 이 아닌 성공 응답은 unknown 이다', async () => {
    server.use(
      http.get('/api/guardians/me', () => new HttpResponse('<html></html>')),
    )
    expect((await errorOf(me())).kind).toBe('unknown')
  })

  it('서버에 닿지 못하면 network 다', async () => {
    server.use(http.get('/api/guardians/me', () => HttpResponse.error()))
    expect((await errorOf(me())).kind).toBe('network')
  })
})
