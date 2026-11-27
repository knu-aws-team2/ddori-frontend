import { deletePushSubscription } from '@/entities/push/api'
import { decodeAccessToken } from '@/entities/session'
import { getAccessToken } from '@/shared/api/access-token'
import { getPushEnvironment } from './environment'

/**
 * 로그아웃할 때 이 기기의 구독을 서버에서 지운다. 절대 reject 하지 않는다.
 * 서버에서 못 지우면 브라우저 구독을 끊어 더는 푸시가 오지 않게 한다.
 */
export async function releasePushSubscription(
  token: string | null,
): Promise<void> {
  if (!token) return
  // 관리자는 구독을 등록하지 않으므로 지울 것도 없다.
  const role = decodeAccessToken(token)?.role
  if (role !== 'CHILD' && role !== 'GUARDIAN') return
  try {
    const env = getPushEnvironment()
    if (env.support() !== 'supported') return
    const registration = await env.getRegistration()
    const subscription = await registration?.pushManager.getSubscription()
    if (!subscription) return
    try {
      await deletePushSubscription(subscription.endpoint, token)
    } catch {
      // 그 사이 다시 로그인했으면 새 세션이 등록한 구독이라 끊지 않는다.
      if (getAccessToken() === null) await subscription.unsubscribe()
    }
  } catch {
    // 로그아웃을 막지 않는다.
  }
}
