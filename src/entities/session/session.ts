import {
  decodeAccessToken,
  type Role,
  type Session,
} from '@/entities/session/decode-access-token'
import { clearAccessToken, setAccessToken } from '@/shared/api/access-token'
import { paths } from '@/shared/lib/paths'

/**
 * 로그인 API 가 준 토큰을 저장하고 세션을 돌려준다. 보호자 로그인과 아이 로그인이 같이 쓴다.
 * 토큰이 없거나 읽을 수 없으면 저장하지 않고 null 을 돌려준다.
 */
export function startSession(accessToken: string | undefined): Session | null {
  const session = decodeAccessToken(accessToken)
  if (!session || !accessToken) return null
  setAccessToken(accessToken)
  return session
}

export function endSession(): void {
  clearAccessToken()
}

export function homePathFor(role: Role): string {
  if (role === 'GUARDIAN') return paths.guardianHome
  if (role === 'ADMIN') return paths.adminHome
  return paths.childHome
}

export function loginPathFor(role: Role): string {
  if (role === 'GUARDIAN') return paths.guardianLogin
  if (role === 'ADMIN') return paths.adminLogin
  return paths.childLogin
}
