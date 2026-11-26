import { http, HttpResponse, type RequestHandler } from 'msw'
import { listAlertsFor, readAlertFor, saveReplyFor } from '@/mocks/alerts'
import {
  addChild,
  addGuardian,
  consumeLinkCode,
  findChildById,
  findChildOf,
  findGuardianById,
  findGuardianByLoginId,
  issueLinkCode,
  listChildrenOf,
  type MockChild,
  type MockGuardian,
} from '@/mocks/db'
import { listGuardianAlertsFor } from '@/mocks/guardian-alerts'
import { isMockRegion, mockRegions } from '@/mocks/regions'
import { sseResponse } from '@/mocks/sse'
import { childToken, guardianToken, readMockToken } from '@/mocks/token'
import type { components } from '@/shared/api/schema'

// backend README 의 "인증", "아이 로그인", "아이 지역과 재난 알림 조회", "아이 응답", "보호자 아이 상태 조회", "보호자 실시간 갱신 스트림" 절과 같은 규칙으로 답한다.

type LoginRequest = components['schemas']['LoginRequest']
type SignupRequest = components['schemas']['SignupRequest']
type ChildLoginRequest = components['schemas']['ChildLoginRequest']
type ChildCreateRequest = components['schemas']['ChildCreateRequest']
type AlertReplyRequest = components['schemas']['AlertReplyRequest']
type ReplyLocation = components['schemas']['ReplyLocation']
type FieldError = { field: string; message: string }

const TITLES: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  500: 'Internal Server Error',
}

/** backend 와 같은 ProblemDetail + code 응답. */
export function problem(
  status: number,
  code: string,
  detail: string,
  extra: { errors?: FieldError[] } = {},
) {
  return HttpResponse.json(
    { status, title: TITLES[status] ?? 'Error', detail, code, ...extra },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  )
}

export const unauthorized = () =>
  problem(401, 'UNAUTHORIZED', '로그인이 필요해요.')

const forbidden = () => problem(403, 'FORBIDDEN', '접근 권한이 없어요.')

function invalidInput(errors: FieldError[]) {
  return problem(400, 'INVALID_INPUT', '입력값을 확인해 주세요.', { errors })
}

async function readJson<T>(request: Request): Promise<Partial<T> | null> {
  try {
    const body: unknown = await request.json()
    return typeof body === 'object' && body !== null
      ? (body as Partial<T>)
      : null
  } catch {
    return null
  }
}

const invalidBody = () =>
  problem(400, 'INVALID_REQUEST_BODY', '요청 형식이 올바르지 않아요.')

// backend 처럼 /api/auth/** 에 토큰이 붙어 오면 401 을 준다. 프론트가 토큰을 붙이지 않는지 확인하는 용도다.
function rejectsToken(request: Request) {
  return request.headers.has('Authorization') ? unauthorized() : null
}

function validateSignup(body: Partial<SignupRequest>): FieldError[] {
  const errors: FieldError[] = []
  if (!/^[a-z0-9]{4,20}$/.test(body.loginId ?? '')) {
    errors.push({
      field: 'loginId',
      message: '아이디는 영문 소문자와 숫자로 4~20자여야 해요.',
    })
  }
  if (!/^[\x21-\x7E]{8,64}$/.test(body.password ?? '')) {
    errors.push({
      field: 'password',
      message: '비밀번호는 공백 없이 8~64자여야 해요.',
    })
  }
  const name = body.name ?? ''
  if (name.trim().length < 1 || name.length > 20) {
    errors.push({ field: 'name', message: '이름은 1~20자여야 해요.' })
  }
  return errors
}

// 토큰 유효 시간(초). 보호자 24시간, 아이 30일.
const GUARDIAN_TOKEN_SECONDS = 86_400
const CHILD_TOKEN_SECONDS = 2_592_000

const authHandlers: RequestHandler[] = [
  http.post('/api/auth/guardian/signup', async ({ request }) => {
    const rejected = rejectsToken(request)
    if (rejected) return rejected
    const body = await readJson<SignupRequest>(request)
    if (!body) return invalidBody()
    const errors = validateSignup(body)
    if (errors.length > 0) return invalidInput(errors)
    if (findGuardianByLoginId(body.loginId!)) {
      return problem(409, 'DUPLICATE_LOGIN_ID', '이미 사용 중인 아이디예요.')
    }
    const created = addGuardian({
      loginId: body.loginId!,
      password: body.password!,
      name: body.name!,
    })
    return HttpResponse.json({ id: created.id }, { status: 201 })
  }),

  http.post('/api/auth/guardian/login', async ({ request }) => {
    const rejected = rejectsToken(request)
    if (rejected) return rejected
    const body = await readJson<LoginRequest>(request)
    if (!body) return invalidBody()
    const errors: FieldError[] = []
    if (!body.loginId) {
      errors.push({ field: 'loginId', message: '아이디를 입력해 주세요.' })
    }
    if (!body.password) {
      errors.push({ field: 'password', message: '비밀번호를 입력해 주세요.' })
    }
    if (errors.length > 0) return invalidInput(errors)
    // 아이디가 없을 때와 비밀번호가 틀릴 때 같은 오류다.
    const guardian = findGuardianByLoginId(body.loginId!)
    if (!guardian || guardian.password !== body.password) {
      return problem(
        401,
        'INVALID_CREDENTIALS',
        '아이디 또는 비밀번호가 맞지 않아요.',
      )
    }
    return HttpResponse.json({
      accessToken: guardianToken(guardian.id),
      expiresIn: GUARDIAN_TOKEN_SECONDS,
    })
  }),

  http.post('/api/auth/child/login', async ({ request }) => {
    const rejected = rejectsToken(request)
    if (rejected) return rejected
    const body = await readJson<ChildLoginRequest>(request)
    if (!body) return invalidBody()
    const { linkCode } = body
    if (typeof linkCode !== 'string' || !/^\d{6}$/.test(linkCode)) {
      return invalidInput([
        { field: 'linkCode', message: '연결 코드는 숫자 6자리여야 해요.' },
      ])
    }
    // 없는 코드, 만료된 코드, 이미 쓴 코드는 모두 같은 오류다.
    const child = consumeLinkCode(linkCode)
    if (!child) {
      return problem(
        401,
        'INVALID_LINK_CODE',
        '연결 코드가 올바르지 않거나 만료됐어요.',
      )
    }
    return HttpResponse.json({
      accessToken: childToken(child.id),
      expiresIn: CHILD_TOKEN_SECONDS,
    })
  }),
]

/**
 * backend 처럼 토큰을 확인한다. 토큰이 없거나 만료됐으면 401, 역할이 다르면 403 이다.
 * 통과하면 토큰의 sub, role 을 돌려준다.
 */
function authenticate(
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

// backend 의 ChildCreateRequest 검증(이름 공백 아님, 20자 이하, 지역은 GET /api/regions 목록 안)과 같다.
function validateChildCreate(body: Partial<ChildCreateRequest>): FieldError[] {
  const errors: FieldError[] = []
  const name = typeof body.name === 'string' ? body.name : ''
  if (name.trim().length < 1 || name.length > 20) {
    errors.push({ field: 'name', message: '이름은 1~20자여야 해요.' })
  }
  const regionName = typeof body.regionName === 'string' ? body.regionName : ''
  if (!isMockRegion(regionName)) {
    errors.push({
      field: 'regionName',
      message: '지역을 목록에서 골라 주세요.',
    })
  }
  return errors
}

const guardianHandlers: RequestHandler[] = [
  http.get('/api/guardians/me', ({ request }) => {
    const auth = authenticateGuardian(request)
    if ('error' in auth) return auth.error
    const { id, loginId, name } = auth.guardian
    return HttpResponse.json({ id, loginId, name })
  }),

  // 내 아이 목록(등록한 순서). 연결 코드는 담지 않는다. 지역이 없던 시절의 아이는 regionName 이 null 이다.
  http.get('/api/guardians/me/children', ({ request }) => {
    const auth = authenticateGuardian(request)
    if ('error' in auth) return auth.error
    return HttpResponse.json(
      listChildrenOf(auth.guardian.id).map(({ id, name, regionName }) => ({
        id,
        name,
        regionName,
      })),
    )
  }),

  http.post('/api/guardians/me/children', async ({ request }) => {
    const auth = authenticateGuardian(request)
    if ('error' in auth) return auth.error
    const body = await readJson<ChildCreateRequest>(request)
    if (!body) return invalidBody()
    const errors = validateChildCreate(body)
    if (errors.length > 0) return invalidInput(errors)
    const child = addChild({
      guardianId: auth.guardian.id,
      name: body.name!,
      regionName: body.regionName!,
    })
    return HttpResponse.json(
      {
        id: child.id,
        name: child.name,
        regionName: child.regionName,
        ...issueLinkCode(child),
      },
      { status: 201 },
    )
  }),

  http.post(
    '/api/guardians/me/children/:childId/link-code',
    ({ request, params }) => {
      const auth = authenticateGuardian(request)
      if ('error' in auth) return auth.error
      // 다른 보호자의 아이도 없는 아이와 같이 본다.
      const child = findChildOf(auth.guardian.id, Number(params.childId))
      if (!child) {
        return problem(404, 'CHILD_NOT_FOUND', '아이를 찾을 수 없어요.')
      }
      return HttpResponse.json(issueLinkCode(child))
    },
  ),

  http.get('/api/guardians/me/alerts', ({ request }) => {
    const auth = authenticateGuardian(request)
    if ('error' in auth) return auth.error
    return HttpResponse.json(listGuardianAlertsFor(auth.guardian.id))
  }),

  // 실시간 스트림. 기본은 connected 만 보내고 열어 둔다(15초 ping 은 흉내 내지 않는다).
  // 401, 403 은 backend 처럼 스트림이 열리기 전에 JSON 으로 준다.
  http.get('/api/guardians/me/events', ({ request }) => {
    const auth = authenticateGuardian(request)
    if ('error' in auth) return auth.error
    return sseResponse(request, (sink) => sink.send('connected', {}))
  }),
]

export const alertNotFound = () =>
  problem(404, 'ALERT_NOT_FOUND', '재난 알림을 찾을 수 없어요.')

/** backend 의 ReplyLocation 검증(위도 -90~90, 경도 -180~180, 정확도 0 이상)과 같다. */
function validateReplyLocation(location: Partial<ReplyLocation>): FieldError[] {
  const errors: FieldError[] = []
  const { latitude, longitude, accuracyMeters } = location
  if (typeof latitude !== 'number' || latitude < -90 || latitude > 90) {
    errors.push({
      field: 'location.latitude',
      message: '위도가 올바르지 않아요.',
    })
  }
  if (typeof longitude !== 'number' || longitude < -180 || longitude > 180) {
    errors.push({
      field: 'location.longitude',
      message: '경도가 올바르지 않아요.',
    })
  }
  if (
    accuracyMeters !== undefined &&
    accuracyMeters !== null &&
    (typeof accuracyMeters !== 'number' || accuracyMeters < 0)
  ) {
    errors.push({
      field: 'location.accuracyMeters',
      message: '정확도가 올바르지 않아요.',
    })
  }
  return errors
}

const childHandlers: RequestHandler[] = [
  http.get('/api/children/me', ({ request }) => {
    const auth = authenticateChild(request)
    if ('error' in auth) return auth.error
    const { id, name, regionName } = auth.child
    // backend 는 지역이 없으면 regionName 을 null 로 보낸다(Spring 기본값). 생성 타입은 string? 이라 null 을 넓혀 적는다.
    const body: Omit<components['schemas']['ChildMeResponse'], 'regionName'> & {
      regionName: string | null
    } = {
      id,
      name,
      regionName,
      totalPoints: 0,
      level: 1,
      levelTitle: '새싹 대원',
    }
    return HttpResponse.json(body)
  }),

  http.get('/api/children/me/alerts', ({ request }) => {
    const auth = authenticateChild(request)
    if ('error' in auth) return auth.error
    return HttpResponse.json(listAlertsFor(auth.child.regionName))
  }),

  http.get('/api/children/me/alerts/:alertId', ({ request, params }) => {
    const auth = authenticateChild(request)
    if ('error' in auth) return auth.error
    const alertId = Number(params.alertId)
    // 화면은 목록에서 받은 id 만 보낸다. 그 밖의 값은 없는 알림으로 본다.
    const alert = Number.isSafeInteger(alertId)
      ? readAlertFor(auth.child, alertId)
      : undefined
    if (!alert) return alertNotFound()
    return HttpResponse.json(alert)
  }),

  http.put(
    '/api/children/me/alerts/:alertId/reply',
    async ({ request, params }) => {
      const auth = authenticateChild(request)
      if ('error' in auth) return auth.error
      const body = await readJson<AlertReplyRequest>(request)
      if (!body) return invalidBody()
      const { status } = body
      if (status === undefined || status === null) {
        return invalidInput([
          { field: 'status', message: '응답을 골라 주세요.' },
        ])
      }
      if (status !== 'SAFE' && status !== 'HELP') return invalidBody()
      const location = body.location ?? null
      if (location !== null) {
        const errors = validateReplyLocation(location)
        if (errors.length > 0) return invalidInput(errors)
      }
      if (status === 'SAFE' && location !== null) {
        return problem(
          400,
          'LOCATION_NOT_ALLOWED',
          '괜찮아요에는 위치를 보내지 않아요.',
        )
      }
      const alertId = Number(params.alertId)
      const saved = Number.isSafeInteger(alertId)
        ? saveReplyFor(auth.child, alertId, status, location)
        : undefined
      if (!saved) return alertNotFound()
      return HttpResponse.json(saved)
    },
  ),
]

const commonHandlers: RequestHandler[] = [
  // 로그인한 사용자면 역할과 상관없이 볼 수 있다.
  http.get('/api/regions', ({ request }) => {
    const auth = authenticate(request, ['GUARDIAN', 'CHILD'])
    if ('error' in auth) return auth.error
    return HttpResponse.json(mockRegions)
  }),
]

/** 기본(default) 시나리오. 테스트도 이 핸들러로 시작한다. */
export const handlers: RequestHandler[] = [
  ...authHandlers,
  ...guardianHandlers,
  ...childHandlers,
  ...commonHandlers,
]

/**
 * empty 시나리오용. 목록 API 인 지역 목록, 아이 알림 목록, 보호자 아이 상태, 보호자 아이 목록이 빈 배열이다. 인증 규칙은 default 와 같다.
 * 아이 화면(/child)은 알림이 없어 평상시(K-01), 보호자 화면(/guardian)은 대기(P-01), 기록(/guardian/history)은 기록 없음,
 * 설정(/guardian/settings)은 연결된 아이 없음이 된다.
 */
export const emptyListHandlers: RequestHandler[] = [
  http.get('/api/regions', ({ request }) => {
    const auth = authenticate(request, ['GUARDIAN', 'CHILD'])
    if ('error' in auth) return auth.error
    return HttpResponse.json([])
  }),
  http.get('/api/children/me/alerts', ({ request }) => {
    const auth = authenticateChild(request)
    if ('error' in auth) return auth.error
    return HttpResponse.json([])
  }),
  http.get('/api/guardians/me/alerts', ({ request }) => {
    const auth = authenticateGuardian(request)
    if ('error' in auth) return auth.error
    return HttpResponse.json([])
  }),
  http.get('/api/guardians/me/children', ({ request }) => {
    const auth = authenticateGuardian(request)
    if ('error' in auth) return auth.error
    return HttpResponse.json([])
  }),
]
