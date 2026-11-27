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

/** 로그인한 사용자(아이, 보호자)의 이 기기 푸시 구독을 서버에 다시 등록한다. */
export function usePushSync(): void {
  const queryClient = useQueryClient()
  useEffect(() => {
    void sync(queryClient)
    return subscribeAccessToken(() => void sync(queryClient))
  }, [queryClient])
}
