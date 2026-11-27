import type {
  PushEnvironment,
  PushRegistrationLike,
  PushSubscriptionLike,
  PushSupport,
} from '@/features/push/environment'
import { urlBase64ToUint8Array } from '@/features/push/subscription'
import { MOCK_VAPID_PUBLIC_KEY } from '@/mocks/push'

// 테스트와 개발 서버(?scenario=push-*)가 쓰는 가짜 푸시 환경.

export type FakePushEnvironment = PushEnvironment & {
  emitMessage(data: unknown): void
  current(): PushSubscriptionLike | null
  unsubscribeCalls: number
  subscribeCalls: number
  setPermission(p: NotificationPermission): void
}

function toBase64Url(bytes: Uint8Array): string {
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('')
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function randomBytes(length: number, first?: number): Uint8Array {
  const bytes = crypto.getRandomValues(new Uint8Array(length))
  if (first !== undefined) bytes[0] = first
  return bytes
}

export function createFakePushEnvironment(
  options: {
    support?: PushSupport
    permission?: NotificationPermission
    displayMode?: 'standalone' | 'browser'
    requestResult?: NotificationPermission
    subscribed?: boolean
    registration?: boolean
    // 서비스 워커가 이만큼 늦게 준비되는 상황을 흉내 낸다.
    registrationDelayMs?: number
    samsungBrowser?: boolean
    // 삼성 인터넷 PWA 처럼 subscribe 가 끝나지 않는 상황을 흉내 낸다.
    subscribeHangs?: boolean
  } = {},
): FakePushEnvironment {
  const {
    support = 'supported',
    displayMode = 'browser',
    requestResult = 'granted',
    subscribed = false,
    registration = true,
    registrationDelayMs = 0,
    samsungBrowser = false,
    subscribeHangs = false,
  } = options
  let permission = options.permission ?? 'default'
  let subscription: PushSubscriptionLike | null = null
  let counter = 0
  const listeners = new Set<(data: unknown) => void>()

  function create(key: Uint8Array): PushSubscriptionLike {
    counter += 1
    const endpoint = `https://push.example.test/sub/${counter}`
    const keys = {
      p256dh: toBase64Url(randomBytes(65, 0x04)),
      auth: toBase64Url(randomBytes(16)),
    }
    const created: PushSubscriptionLike = {
      endpoint,
      options: { applicationServerKey: new Uint8Array(key).buffer },
      toJSON: () => ({ endpoint, keys }),
      async unsubscribe() {
        env.unsubscribeCalls += 1
        if (subscription === created) subscription = null
        return true
      },
    }
    return created
  }

  const pushRegistration: PushRegistrationLike = {
    pushManager: {
      async getSubscription() {
        return subscription
      },
      async subscribe({ applicationServerKey }) {
        env.subscribeCalls += 1
        // 실제 브라우저처럼 권한을 아직 안 물었으면 이때 묻는다.
        if (permission === 'default') permission = requestResult
        if (permission !== 'granted')
          throw new DOMException('denied', 'NotAllowedError')
        if (subscribeHangs) return new Promise<PushSubscriptionLike>(() => {})
        subscription = create(applicationServerKey)
        return subscription
      },
    },
  }

  const env: FakePushEnvironment = {
    unsubscribeCalls: 0,
    subscribeCalls: 0,
    support: () => support,
    displayMode: () => displayMode,
    samsungBrowser: () => samsungBrowser,
    permission: () => permission,
    async requestPermission() {
      // 실제 브라우저는 이미 정해진 권한을 바꾸지 않는다.
      if (permission === 'default') permission = requestResult
      return permission
    },
    async getRegistration() {
      if (registrationDelayMs > 0)
        await new Promise((r) => setTimeout(r, registrationDelayMs))
      return registration ? pushRegistration : null
    },
    onMessage(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    emitMessage(data) {
      for (const listener of listeners) listener(data)
    },
    current: () => subscription,
    setPermission(p) {
      permission = p
      // 실제 브라우저처럼 권한을 끄거나 되돌리면 구독도 지운다.
      if (p !== 'granted') subscription = null
    },
  }

  if (subscribed)
    subscription = create(urlBase64ToUint8Array(MOCK_VAPID_PUBLIC_KEY))
  return env
}

export function pushEnvironmentFor(scenario: string): FakePushEnvironment {
  switch (scenario) {
    case 'push-granted':
      return createFakePushEnvironment({
        permission: 'granted',
        subscribed: true,
      })
    case 'push-denied':
      return createFakePushEnvironment({ permission: 'denied' })
    // 홈 화면에 추가한 앱에서 거절한 경우. 브라우저 탭 거절은 push-denied.
    case 'push-denied-app':
      return createFakePushEnvironment({
        permission: 'denied',
        displayMode: 'standalone',
      })
    case 'push-ios-browser':
      return createFakePushEnvironment({ support: 'ios-browser' })
    case 'push-unsupported':
      return createFakePushEnvironment({ support: 'unsupported' })
    case 'push-samsung':
      return createFakePushEnvironment({
        samsungBrowser: true,
        subscribeHangs: true,
      })
    default:
      return createFakePushEnvironment()
  }
}
