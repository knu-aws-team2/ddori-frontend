import createClient, { type Middleware } from 'openapi-fetch'
import { clearAccessToken, getAccessToken } from '@/shared/api/access-token'
import { ApiError, ErrorCode, toApiError } from '@/shared/api/api-error'
import type { paths } from '@/shared/api/schema'

// 가입, 로그인 같은 /api/auth/** 에는 토큰을 붙이지 않는다.
// 잘못되거나 만료된 토큰이 붙으면 열린 주소라도 backend 가 401 을 준다.
const AUTH_PATH_PREFIX = '/api/auth/'
const BEARER_PREFIX = 'Bearer '

function tokenOf(request: Request): string | null {
  const header = request.headers.get('Authorization')
  return header?.startsWith(BEARER_PREFIX)
    ? header.slice(BEARER_PREFIX.length)
    : null
}

async function readCode(response: Response): Promise<string | null> {
  try {
    const body: unknown = await response.clone().json()
    if (typeof body === 'object' && body !== null && 'code' in body) {
      return typeof body.code === 'string' ? body.code : null
    }
  } catch {
    // JSON 이 아니면 code 가 없는 것으로 본다.
  }
  return null
}

/**
 * 지금 토큰을 Bearer 로 붙이고, 붙인 토큰을 돌려준다(없으면 null).
 * openapi-fetch 를 쓰지 않는 요청(보호자 실시간 스트림)도 이 함수로 붙인다.
 */
export function attachAccessToken(headers: Headers): string | null {
  const token = getAccessToken()
  if (token) headers.set('Authorization', `${BEARER_PREFIX}${token}`)
  return token
}

/**
 * 401 UNAUTHORIZED 를 받으면 요청에 쓴 토큰을 지운다. 토큰이 지워지면 경로 보호가 로그인 화면으로 보낸다.
 * 요청을 보낸 사이 다시 로그인해 토큰이 바뀌었으면 새 토큰은 지우지 않는다.
 * openapi-fetch 를 쓰지 않는 요청(보호자 실시간 스트림)도 이 함수로 같은 규칙을 따른다.
 */
export function forgetRejectedToken(
  usedToken: string | null,
  status: number,
  code: string | null,
): void {
  if (status !== 401 || !usedToken || code !== ErrorCode.UNAUTHORIZED) return
  if (usedToken === getAccessToken()) clearAccessToken()
}

const authMiddleware: Middleware = {
  onRequest({ request, schemaPath }) {
    if (schemaPath.startsWith(AUTH_PATH_PREFIX)) {
      request.headers.delete('Authorization')
      return request
    }
    // 호출자가 직접 넣은 Authorization(로그아웃 중 푸시 구독 삭제)은 바꾸지 않는다.
    if (!request.headers.has('Authorization'))
      attachAccessToken(request.headers)
    return request
  },
  async onResponse({ request, response }) {
    if (response.status !== 401) return undefined
    forgetRejectedToken(
      tokenOf(request),
      response.status,
      await readCode(response),
    )
    return undefined
  },
}

/**
 * 앱에서 하나만 쓰는 API 클라이언트. 요청은 같은 출처의 /api 로 간다.
 * 테스트(MSW)가 바꿔 끼운 fetch 를 쓰도록 부를 때마다 globalThis.fetch 를 읽는다.
 */
export const apiClient = createClient<paths>({
  baseUrl: window.location.origin,
  fetch: (request) => globalThis.fetch(request),
})
apiClient.use(authMiddleware)

type ApiResult<T> = {
  data?: T
  error?: unknown
  response: Response
}

/**
 * openapi-fetch 호출 결과를 데이터 또는 ApiError 로 바꾼다.
 * 실패 응답은 ProblemDetail 이면 code 를 담고, JSON 이 아니면 kind 가 unknown 이다.
 * 서버에 닿지 못하면 kind 가 network 다. 요청 취소(AbortError)는 그대로 던진다.
 */
export async function callApi<T>(
  call: () => Promise<ApiResult<T>>,
): Promise<T> {
  let result: ApiResult<T>
  try {
    result = await call()
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error
    }
    // 성공 응답이 JSON 이 아니면 openapi-fetch 가 SyntaxError 를 던진다.
    if (error instanceof SyntaxError) throw new ApiError({ kind: 'unknown' })
    throw new ApiError({ kind: 'network' })
  }
  const { response } = result
  if (!response.ok) throw toApiError(response.status, result.error)
  return result.data as T
}
