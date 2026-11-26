import { HttpResponse } from 'msw'
import {
  findChildById,
  findGuardianById,
  type MockChild,
  type MockGuardian,
} from '@/mocks/db'
import { readMockToken } from '@/mocks/token'

// MSW 핸들러가 함께 쓰는 오류 응답과 토큰 확인. backend README 의 "인증" 절과 같은 규칙이다.

export type FieldError = { field: string; message: string }

const TITLES: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Content',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
}

/** backend 와 같은 ProblemDetail + code 응답. */
export function problem(
  status: number,
  code: string,
  detail: string,
  // errors 말고도 code 마다 붙는 값(예: INVALID_QUESTION 의 rejections)을 넣을 수 있다.
  extra: { errors?: FieldError[]; [key: string]: unknown } = {},
) {
  return HttpResponse.json(
    { status, title: TITLES[status] ?? 'Error', detail, code, ...extra },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  )
}

export const unauthorized = () =>
  problem(401, 'UNAUTHORIZED', '로그인이 필요해요.')

const forbidden = () => problem(403, 'FORBIDDEN', '접근 권한이 없어요.')

/**
 * backend 처럼 토큰을 확인한다. 토큰이 없거나 만료됐으면 401, 역할이 다르면 403 이다.
 * 통과하면 토큰의 sub, role 을 돌려준다.
 */
export function authenticate(
  request: Request,
  roles: readonly string[],
): { token: { sub: string; role: string } } | { error: Response } {
  const token = readMockToken(request.headers.get('Authorization'))
  if (!token) return { error: unauthorized() }
  if (!roles.includes(token.role)) return { error: forbidden() }
  return { token }
}

/** /api/guardians/** 용. 보호자 토큰이고 그 보호자가 있어야 통과한다. */
export function authenticateGuardian(
  request: Request,
): { guardian: MockGuardian } | { error: Response } {
  const result = authenticate(request, ['GUARDIAN'])
  if ('error' in result) return result
  const guardian = findGuardianById(Number(result.token.sub))
  if (!guardian) return { error: unauthorized() }
  return { guardian }
}

/** /api/children/** 용. 아이 토큰이고 그 아이가 있어야 통과한다. */
export function authenticateChild(
  request: Request,
): { child: MockChild } | { error: Response } {
  const result = authenticate(request, ['CHILD'])
  if ('error' in result) return result
  const child = findChildById(Number(result.token.sub))
  if (!child) return { error: unauthorized() }
  return { child }
}
