import type { PushSubscriptionBody } from '@/entities/push/api'
import type { PushRegistrationLike, PushSubscriptionLike } from './environment'

export function urlBase64ToUint8Array(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4))
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

function sameKey(buffer: ArrayBuffer | null, expected: Uint8Array): boolean {
  if (!buffer) return false
  const actual = new Uint8Array(buffer)
  return (
    actual.length === expected.length &&
    actual.every((byte, index) => byte === expected[index])
  )
}

/** 서버 공개키로 만든 구독만 쓴다. 키가 바뀌었으면 옛 구독을 끊고 새로 만든다. */
export async function ensureSubscription(
  registration: PushRegistrationLike,
  publicKey: string,
): Promise<PushSubscriptionLike> {
  if (!publicKey) throw new Error('푸시 공개키가 비어 있어요.')
  const key = urlBase64ToUint8Array(publicKey)
  const existing = await registration.pushManager.getSubscription()
  if (existing) {
    if (sameKey(existing.options.applicationServerKey, key)) return existing
    await existing.unsubscribe()
  }
  return registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: key,
  })
}

export function toSubscriptionBody(
  subscription: PushSubscriptionLike,
): PushSubscriptionBody {
  const { keys } = subscription.toJSON()
  if (!keys?.p256dh || !keys.auth) throw new Error('구독에 암호화 키가 없어요.')
  return {
    endpoint: subscription.endpoint,
    keys: { p256dh: keys.p256dh, auth: keys.auth },
  }
}
