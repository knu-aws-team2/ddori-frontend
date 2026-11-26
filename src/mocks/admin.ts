import { http, HttpResponse, type RequestHandler } from 'msw'
import type {
  AdminLoginRequest,
  AdminSection,
  AdminSectionLesson,
  MockDisasterMessageRequest,
} from '@/entities/admin/api'
import { createMockDisasterAlert, listRecentMockAlerts } from '@/mocks/alerts'
import {
  authenticate,
  type FieldError,
  problem,
  unauthorized,
} from '@/mocks/auth'
import { adminToken } from '@/mocks/token'

const ADMIN_TOKEN_SECONDS = 86_400

// 개발 서버(MSW)와 테스트에서 쓰는 기본 관리자 계정
export const MOCK_ADMIN = {
  id: 1,
  loginId: 'admin',
  password: 'password123',
} as const

// 처음 상태. 레슨을 저장하면 adminSections 에 더하고, resetMockAdmin 이 이 값으로 돌린다.
const seedAdminSections: AdminSection[] = [
  {
    id: 1,
    code: 'EARTHQUAKE',
    title: '흔들흔들! 지진에서 살아남기',
    disasterGroup: '지진',
    displayOrder: 1,
    lessons: [
      {
        id: 1,
        step: 1,
        title: '집에서 흔들릴 때',
        topic: '지진 발생 시 실내 기본 행동요령',
      },
      {
        id: 2,
        step: 2,
        title: '밖으로 나갈 때',
        topic: '흔들림이 멈춘 뒤 계단 대피와 넓은 곳 이동',
      },
      {
        id: 3,
        step: 3,
        title: '흔들림이 멈추면',
        topic: '대피 후 안전 확인과 안내 방송 듣기',
      },
    ],
  },
  {
    id: 2,
    code: 'WATER',
    title: '비와 물에서 안전 지키기',
    disasterGroup: '비와 물',
    displayOrder: 2,
    lessons: [
      {
        id: 4,
        step: 1,
        title: '비가 많이 올 때',
        topic: '호우 발생 시 전기 주의와 높은 곳 대피',
      },
    ],
  },
  {
    id: 3,
    code: 'FIRE',
    title: '불이 났을 때 대피하기',
    disasterGroup: '불',
    displayOrder: 3,
    lessons: [
      {
        id: 5,
        step: 1,
        title: '불이 났을 때',
        topic: '화재 발생 시 알림과 문 손잡이 확인, 계단 대피',
      },
    ],
  },
  {
    id: 4,
    code: 'HEAT',
    title: '더운 여름 건강 지키기',
    disasterGroup: '더위',
    displayOrder: 4,
    lessons: [
      {
        id: 6,
        step: 1,
        title: '아주 더울 때',
        topic: '폭염 발생 시 수분 섭취와 그늘 휴식',
      },
    ],
  },
]

let adminSections: AdminSection[] = cloneSections(seedAdminSections)

function cloneSections(sections: AdminSection[]): AdminSection[] {
  return sections.map((section) => ({
    ...section,
    lessons: (section.lessons ?? []).map((lesson) => ({ ...lesson })),
  }))
}

/** 테스트마다(그리고 개발 서버를 새로고침하면) 관리자 목데이터를 처음 상태로 돌린다. */
export function resetMockAdmin(): void {
  adminSections = cloneSections(seedAdminSections)
}

export function findAdminSection(sectionId: number): AdminSection | undefined {
  return adminSections.find((section) => section.id === sectionId)
}

/** 섹션 끝(마지막 단계 + 1)에 레슨을 붙인다. backend 처럼 단계는 서버가 정한다. */
export function addAdminLesson(
  section: AdminSection,
  lesson: { title: string; topic: string },
): AdminSectionLesson & { id: number; step: number } {
  const lessons = section.lessons ?? []
  const step = Math.max(0, ...lessons.map((l) => l.step ?? 0)) + 1
  const id =
    Math.max(
      0,
      ...adminSections.flatMap((s) => (s.lessons ?? []).map((l) => l.id ?? 0)),
    ) + 1
  const saved = { id, step, title: lesson.title, topic: lesson.topic }
  section.lessons = [...lessons, saved]
  return saved
}

export function authenticateAdmin(request: Request) {
  const result = authenticate(request, ['ADMIN'])
  if ('error' in result) return result
  if (Number(result.token.sub) !== MOCK_ADMIN.id) {
    return { error: unauthorized() }
  }
  return { admin: MOCK_ADMIN }
}

/** 관리자 인증과 훈련 관리 MSW 핸들러. */
export const adminHandlers: RequestHandler[] = [
  http.post('/api/auth/admin/login', async ({ request }) => {
    if (request.headers.has('Authorization')) return unauthorized()
    let body: Partial<AdminLoginRequest> | null
    try {
      const raw: unknown = await request.json()
      body =
        typeof raw === 'object' && raw !== null
          ? (raw as Partial<AdminLoginRequest>)
          : null
    } catch {
      body = null
    }
    if (!body) {
      return problem(
        400,
        'INVALID_REQUEST_BODY',
        '요청 형식이 올바르지 않아요.',
      )
    }
    const errors: FieldError[] = []
    if (!body.loginId) {
      errors.push({ field: 'loginId', message: '아이디를 입력해 주세요.' })
    }
    if (!body.password) {
      errors.push({ field: 'password', message: '비밀번호를 입력해 주세요.' })
    }
    if (errors.length > 0) {
      return problem(400, 'INVALID_INPUT', '입력값을 확인해 주세요.', {
        errors,
      })
    }
    if (
      body.loginId !== MOCK_ADMIN.loginId ||
      body.password !== MOCK_ADMIN.password
    ) {
      return problem(
        401,
        'INVALID_CREDENTIALS',
        '아이디 또는 비밀번호가 맞지 않아요.',
      )
    }
    return HttpResponse.json({
      accessToken: adminToken(MOCK_ADMIN.id),
      expiresIn: ADMIN_TOKEN_SECONDS,
    })
  }),

  http.get('/api/admin/me', ({ request }) => {
    const auth = authenticateAdmin(request)
    if ('error' in auth) return auth.error
    return HttpResponse.json({
      id: auth.admin.id,
      loginId: auth.admin.loginId,
    })
  }),

  http.get('/api/admin/training/sections', ({ request }) => {
    const auth = authenticateAdmin(request)
    if ('error' in auth) return auth.error
    return HttpResponse.json(adminSections)
  }),

  http.get('/api/mock/disaster-messages', ({ request }) => {
    const auth = authenticateAdmin(request)
    if ('error' in auth) return auth.error
    return HttpResponse.json(listRecentMockAlerts())
  }),

  http.post('/api/mock/disaster-messages', async ({ request }) => {
    const auth = authenticateAdmin(request)
    if ('error' in auth) return auth.error
    let body: Partial<MockDisasterMessageRequest> | null
    try {
      const raw: unknown = await request.json()
      body =
        typeof raw === 'object' && raw !== null
          ? (raw as Partial<MockDisasterMessageRequest>)
          : null
    } catch {
      body = null
    }
    if (!body) {
      return problem(
        400,
        'INVALID_REQUEST_BODY',
        '요청 형식이 올바르지 않아요.',
      )
    }
    const errors: FieldError[] = []
    if (
      body.serialNumber !== undefined &&
      body.serialNumber !== null &&
      (typeof body.serialNumber !== 'string' ||
        body.serialNumber.length > 50 ||
        !/^MOCK-\S+$/.test(body.serialNumber))
    ) {
      errors.push({
        field: 'serialNumber',
        message: '일련번호는 MOCK-으로 시작하고 공백이 없어야 합니다.',
      })
    }
    if (typeof body.message !== 'string' || !body.message.trim()) {
      errors.push({
        field: 'message',
        message: '재난문자 내용을 입력해 주세요.',
      })
    }
    if (typeof body.regionName !== 'string' || !body.regionName.trim()) {
      errors.push({
        field: 'regionName',
        message: '수신 지역을 입력해 주세요.',
      })
    }
    if (
      body.emergencyStep !== '위급재난' &&
      body.emergencyStep !== '긴급재난' &&
      body.emergencyStep !== '안전안내'
    ) {
      errors.push({
        field: 'emergencyStep',
        message: '긴급단계는 위급재난, 긴급재난, 안전안내 중 하나입니다.',
      })
    }
    if (
      typeof body.disasterType !== 'string' ||
      !body.disasterType.trim() ||
      body.disasterType.length > 30
    ) {
      errors.push({
        field: 'disasterType',
        message: '재난 종류는 1~30자여야 해요.',
      })
    }
    if (errors.length > 0) {
      return problem(400, 'INVALID_INPUT', '입력값을 확인해 주세요.', {
        errors,
      })
    }

    const result = createMockDisasterAlert({
      serialNumber: body.serialNumber ?? undefined,
      message: body.message!,
      regionName: body.regionName!,
      emergencyStep: body.emergencyStep!,
      disasterType: body.disasterType!,
    })
    return HttpResponse.json(result, { status: result.created ? 201 : 200 })
  }),
]

/** empty 시나리오용. 관리자 섹션 목록과 최근 모의 알림 목록을 빈 배열로 돌려준다. */
export const adminEmptyListHandlers: RequestHandler[] = [
  http.get('/api/admin/training/sections', ({ request }) => {
    const auth = authenticateAdmin(request)
    if ('error' in auth) return auth.error
    return HttpResponse.json([])
  }),
  http.get('/api/mock/disaster-messages', ({ request }) => {
    const auth = authenticateAdmin(request)
    if ('error' in auth) return auth.error
    return HttpResponse.json([])
  }),
]
