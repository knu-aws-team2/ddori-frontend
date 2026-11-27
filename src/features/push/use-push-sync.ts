import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { pushPublicKeyQuery, savePushSubscription } from '@/entities/push/api'
import { decodeAccessToken } from '@/entities/session'
import { getAccessToken, subscribeAccessToken } from '@/shared/api/access-token'
import { getPushEnvironment } from './environment'
import { ensureSubscription, toSubscriptionBody } from './subscription'

// 저장에 성공한 `${token}|${endpoint}`. 같은 조합은 다시 보내지 않는다.
const synced = new Set<string>()
// 지금 등록을 진행 중인 토큰. StrictMode 의 이중 effect 가 두 번 보내지 않게 한다.
let inFlightToken: string | null = null

/** 테스트용. */
export function resetPushSyncMemory(): void {
  synced.clear()
  inFlightToken = null
}

async function sync(queryClient: QueryClient): Promise<void> {
  const token = getAccessToken()
  if (!token || token === inFlightToken) return
  const role = decodeAccessToken(token)?.role
  if (role !== 'CHILD' && role !== 'GUARDIAN') return
  const env = getPushEnvironment()
  if (env.support() !== 'supported' || env.permission() !== 'granted') return
  inFlightToken = token
  try {
    const registration = await env.getRegistration()
    if (!registration) return
    const publicKey = await queryClient.fetchQuery(pushPublicKeyQuery())
    const body = toSubscriptionBody(
      await ensureSubscription(registration, publicKey),
    )
    const key = `${token}|${body.endpoint}`
    // 기다리는 사이 사용자가 바뀌었으면 새 토큰의 실행에 맡긴다.
    if (synced.has(key) || getAccessToken() !== token) return
    await savePushSubscription(body)
    synced.add(key)
  } catch {
    // 조용히 넘긴다. 다음 토큰 변경 때 다시 시도한다.
  } finally {
    if (inFlightToken === token) inFlightToken = null
  }
}

function readPermission(): NotificationPermission | null {
  const env = getPushEnvironment()
  // 지원하지 않는 브라우저는 Notification 이 없어 권한을 읽으면 예외가 난다.
  return env.support() === 'supported' ? env.permission() : null
}

/**
 * 로그인한 사용자(아이, 보호자)의 이 기기 푸시 구독을 서버에 다시 등록한다.
 * 앱을 열 때, 토큰이 바뀔 때, 그리고 화면이 다시 보였는데 권한이 허용으로 바뀌었을 때 돈다.
 * 마지막은 휴대폰 설정에서 알림을 다시 허용하고 돌아온 경우다(#121). 브라우저는 권한을 끄면 구독을 지우므로 다시 만들어야 한다.
 */
export function usePushSync(): void {
  const queryClient = useQueryClient()
  useEffect(() => {
    void sync(queryClient)
    let seen = readPermission()
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') return
      const next = readPermission()
      const regranted = next === 'granted' && seen !== 'granted'
      seen = next
      if (regranted) void sync(queryClient)
    }
    window.addEventListener('visibilitychange', onVisibility)
    const unsubscribe = subscribeAccessToken(() => void sync(queryClient))
    return () => {
      window.removeEventListener('visibilitychange', onVisibility)
      unsubscribe()
    }
  }, [queryClient])
}
