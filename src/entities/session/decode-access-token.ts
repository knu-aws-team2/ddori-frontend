export type Role = 'GUARDIAN' | 'CHILD' | 'ADMIN'

export type Session = {
  role: Role
  /** 만료 시각(밀리초). */
  expiresAt: number
}

const ROLES: readonly string[] = ['GUARDIAN', 'CHILD', 'ADMIN'] satisfies Role[]

function isRole(value: unknown): value is Role {
  return typeof value === 'string' && ROLES.includes(value)
}

/** base64url(패딩 없음 가능)을 UTF-8 문자열로 푼다. 올바르지 않으면 null. */
function decodeBase64Url(input: string): string | null {
  if (!/^[A-Za-z0-9_-]*$/.test(input) || input.length % 4 === 1) return null
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
  try {
    const binary = atob(padded)
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return null
  }
}

/**
 * access token(JWT) payload 에서 역할과 만료 시각을 읽는다. 서명은 검증하지 않는다.
 * 화면을 나누는 데만 쓰고, 권한은 backend 가 판단한다.
 * 형식이 틀리거나, 모르는 역할이거나, 만료됐으면 null 이다.
 */
export function decodeAccessToken(
  token: string | null | undefined,
  now: number = Date.now(),
): Session | null {
  if (!token) return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const json = decodeBase64Url(parts[1])
  if (json === null) return null
  let payload: unknown
  try {
    payload = JSON.parse(json)
  } catch {
    return null
  }
  if (typeof payload !== 'object' || payload === null) return null
  const { role, exp } = payload as Record<string, unknown>
  if (!isRole(role)) return null
  if (typeof exp !== 'number' || !Number.isFinite(exp)) return null
  const expiresAt = exp * 1000
  if (expiresAt <= now) return null
  return { role, expiresAt }
}
