import { deletePushSubscription } from '@/entities/push/api'
import { getPushEnvironment } from './environment'

/**
 * 로그아웃할 때 이 기기의 구독을 서버에서 지운다. 절대 reject 하지 않는다.
 * 서버에서 못 지우면 브라우저 구독을 끊어 더는 푸시가 오지 않게 한다.
 */
export async function releasePushSubscription(
  token: string | null,
): Promise<void> {
  if (!token) return
  try {
    const env = getPushEnvironment()
    if (env.support() !== 'supported') return
    const registration = await env.getRegistration()
    const subscription = await registration?.pushManager.getSubscription()
    if (!subscription) return
    try {
      await deletePushSubscription(subscription.endpoint, token)
    } catch {
      await subscription.unsubscribe()
    }
  } catch {
    // 로그아웃을 막지 않는다.
  }
}
