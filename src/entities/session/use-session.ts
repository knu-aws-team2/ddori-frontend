import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import {
  decodeAccessToken,
  type Session,
} from '@/entities/session/decode-access-token'
import { getAccessToken, subscribeAccessToken } from '@/shared/api/access-token'

// setTimeout 이 받을 수 있는 가장 긴 시간(약 24.8일). 아이 토큰(30일)은 이보다 길다.
const MAX_TIMEOUT_MS = 2 ** 31 - 1

/**
 * 지금 로그인한 세션. 같은 탭과 다른 탭의 로그인, 로그아웃을 따라 바뀌고,
 * 토큰이 만료되면 null 이 된다.
 */
export function useSession(): Session | null {
  const token = useSyncExternalStore(
    subscribeAccessToken,
    getAccessToken,
    () => null,
  )
  // 만료 시각이 지나면 값을 바꿔 다시 계산하게 한다.
  const [expiryTick, setExpiryTick] = useState(0)
  const session = useMemo(
    () => decodeAccessToken(token),
    // expiryTick 은 만료 뒤 다시 계산하려고 넣는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [token, expiryTick],
  )

  useEffect(() => {
    if (!session) return undefined
    const delay = Math.min(
      Math.max(session.expiresAt - Date.now(), 0),
      MAX_TIMEOUT_MS,
    )
    const timer = window.setTimeout(() => setExpiryTick((n) => n + 1), delay)
    return () => window.clearTimeout(timer)
  }, [session])

  return session
}
