export const PUSH_TYPES = [
  'alert-received',
  'reply-changed',
  'no-response',
] as const
export type PushType = (typeof PUSH_TYPES)[number]

export type PushPayload = {
  type: PushType
  alertId: number
  title: string
  body: string
  url: string
  /** 보호자 푸시(reply-changed, no-response)에만 온다. */
  childId?: number
}

const ALLOWED_ROOTS = ['/child', '/guardian']

/** 앱 안의 아이, 보호자 경로만 허용한다. 그 밖은 '/' 로 바꾼다. */
export function safePushUrl(url: unknown): string {
  if (typeof url !== 'string') return '/'
  const ok = ALLOWED_ROOTS.some(
    (root) =>
      url === root || url.startsWith(`${root}/`) || url.startsWith(`${root}?`),
  )
  return ok ? url : '/'
}

function isPushType(value: unknown): value is PushType {
  return PUSH_TYPES.some((t) => t === value)
}

function isFilledString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

export function parsePushPayload(data: unknown): PushPayload | null {
  if (typeof data !== 'object' || data === null) return null
  const { type, alertId, title, body, url, childId } = data as Record<
    string,
    unknown
  >
  if (!isPushType(type)) return null
  if (typeof alertId !== 'number' || !Number.isInteger(alertId)) return null
  if (!isFilledString(title) || !isFilledString(body)) return null
  const result: PushPayload = {
    type,
    alertId,
    title,
    body,
    url: safePushUrl(url),
  }
  if (typeof childId === 'number' && Number.isInteger(childId)) {
    result.childId = childId
  }
  return result
}
