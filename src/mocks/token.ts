// MSW 가 돌려주는 가짜 access token. 서명은 의미가 없고, payload 모양만 backend 와 같다(sub, role, exp).

function base64UrlEncode(text: string): string {
  const bytes = new TextEncoder().encode(text)
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('')
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function createMockToken(
  payload: Record<string, unknown>,
  { expiresInSeconds = 86_400 }: { expiresInSeconds?: number } = {},
): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = base64UrlEncode(
    JSON.stringify({
      exp: Math.floor(Date.now() / 1000) + expiresInSeconds,
      ...payload,
    }),
  )
  return `${header}.${body}.mock-signature`
}

export function guardianToken(id = 1): string {
  return createMockToken({ sub: String(id), role: 'GUARDIAN' })
}

export function childToken(id = 10): string {
  return createMockToken(
    { sub: String(id), role: 'CHILD' },
    {
      expiresInSeconds: 2_592_000,
    },
  )
}

export function adminToken(id = 1): string {
  return createMockToken({ sub: String(id), role: 'ADMIN' })
}

/** 핸들러에서 토큰의 sub, role 을 읽는다. 읽지 못하면 null. */
export function readMockToken(
  authorization: string | null,
): { sub: string; role: string } | null {
  if (!authorization?.startsWith('Bearer ')) return null
  const payload = authorization.slice('Bearer '.length).split('.')[1]
  if (!payload) return null
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4))
    const json = new TextDecoder().decode(
      Uint8Array.from(binary, (char) => char.charCodeAt(0)),
    )
    const { sub, role, exp } = JSON.parse(json) as Record<string, unknown>
    if (typeof sub !== 'string' || typeof role !== 'string') return null
    if (typeof exp !== 'number' || exp * 1000 <= Date.now()) return null
    return { sub, role }
  } catch {
    return null
  }
}
