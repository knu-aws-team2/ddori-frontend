import {
  decodeAccessToken,
  type Role,
  type Session,
} from '@/entities/session/decode-access-token'
import { clearAccessToken, setAccessToken } from '@/shared/api/access-token'
import { paths } from '@/shared/lib/paths'

/** 읽을 수 있고 요청한 역할과 일치하는 토큰을 저장한다. */
export function startSession(
  accessToken: string | undefined,
  expectedRole?: Role,
): Session | null {
  const session = decodeAccessToken(accessToken)
  if (!session || !accessToken) return null
  if (expectedRole && session.role !== expectedRole) return null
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
