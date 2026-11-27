// backend 명세(OpenAPI)에 오류 응답 스키마와 code 목록이 없어서, 오류 모양과 이 앱이 분기하는 code 만 손으로 적는다.
// 기준은 backend README 의 "에러 응답" 절(ProblemDetail + code, errors[].field/message)이다.
// 명세에 오류 스키마가 생기면 생성 타입으로 바꾼다.
export const ErrorCode = {
  INVALID_INPUT: 'INVALID_INPUT',
  DUPLICATE_LOGIN_ID: 'DUPLICATE_LOGIN_ID',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  INVALID_LINK_CODE: 'INVALID_LINK_CODE',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  CHILD_NOT_FOUND: 'CHILD_NOT_FOUND',
  ALERT_NOT_FOUND: 'ALERT_NOT_FOUND',
  LESSON_NOT_FOUND: 'LESSON_NOT_FOUND',
  LESSON_LOCKED: 'LESSON_LOCKED',
  SECTION_NOT_FOUND: 'SECTION_NOT_FOUND',
  GROUNDING_NOT_FOUND: 'GROUNDING_NOT_FOUND',
  INVALID_QUESTION: 'INVALID_QUESTION',
  QUESTION_GENERATION_FAILED: 'QUESTION_GENERATION_FAILED',
  QUESTION_GENERATION_UNAVAILABLE: 'QUESTION_GENERATION_UNAVAILABLE',
  QA_ANSWER_FAILED: 'QA_ANSWER_FAILED',
  QA_UNAVAILABLE: 'QA_UNAVAILABLE',
  PUSH_UNAVAILABLE: 'PUSH_UNAVAILABLE',
  VOICE_SYNTHESIS_FAILED: 'VOICE_SYNTHESIS_FAILED',
  VOICE_UNAVAILABLE: 'VOICE_UNAVAILABLE',
} as const

/**
 * - `problem`: 서버가 ProblemDetail 과 code 로 답했다.
 * - `network`: 서버에 닿지 못했다(오프라인, 연결 끊김).
 * - `unknown`: 응답은 왔지만 JSON 이 아니거나 code 가 없다.
 */
export type ApiErrorKind = 'problem' | 'network' | 'unknown'

export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status: number | null
  readonly code: string | null
  /** 필드 이름별 첫 번째 메시지. INVALID_INPUT 일 때만 채운다. */
  readonly fieldErrors: Readonly<Record<string, string>>
  /**
   * ProblemDetail 본문 전체. code 마다 붙는 값(예: INVALID_QUESTION 의 rejections)을 읽을 때 쓴다.
   * kind 가 problem 이 아니면 빈 객체다.
   */
  readonly body: Readonly<Record<string, unknown>>

  constructor(options: {
    kind: ApiErrorKind
    status?: number | null
    code?: string | null
    fieldErrors?: Record<string, string>
    body?: Record<string, unknown>
  }) {
    super(
      `API 오류(${options.kind}, ${options.status ?? '-'}, ${options.code ?? '-'})`,
    )
    this.name = 'ApiError'
    this.kind = options.kind
    this.status = options.status ?? null
    this.code = options.code ?? null
    this.fieldErrors = options.fieldErrors ?? {}
    this.body = options.body ?? {}
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

export function hasErrorCode(error: unknown, code: string): boolean {
  return isApiError(error) && error.code === code
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** errors 의 순서는 정해져 있지 않다. 한 필드에 여러 개면 처음 받은 것만 남긴다. */
function readFieldErrors(errors: unknown): Record<string, string> {
  const result: Record<string, string> = {}
  if (!Array.isArray(errors)) return result
  for (const item of errors) {
    if (!isRecord(item)) continue
    const { field, message } = item
    if (typeof field !== 'string' || typeof message !== 'string') continue
    if (!Object.hasOwn(result, field)) result[field] = message
  }
  return result
}

/** 실패 응답 본문을 ApiError 로 바꾼다. body 는 JSON 으로 읽은 값이거나, 읽지 못한 문자열이다. */
export function toApiError(status: number, body: unknown): ApiError {
  if (!isRecord(body) || typeof body.code !== 'string') {
    return new ApiError({ kind: 'unknown', status })
  }
  return new ApiError({
    kind: 'problem',
    status,
    code: body.code,
    fieldErrors: readFieldErrors(body.errors),
    body,
  })
}
