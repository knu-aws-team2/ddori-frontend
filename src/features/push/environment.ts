// 브라우저 푸시 API 를 한곳에 모은 어댑터. 테스트와 개발 서버는 가짜 환경을 끼운다.

export type PushSupport = 'supported' | 'unsupported' | 'ios-browser'

export type PushSubscriptionLike = {
  endpoint: string
  options: { applicationServerKey: ArrayBuffer | null }
  toJSON(): PushSubscriptionJSON
  unsubscribe(): Promise<boolean>
}

export type PushRegistrationLike = {
  pushManager: {
    getSubscription(): Promise<PushSubscriptionLike | null>
    subscribe(options: {
      userVisibleOnly: true
      applicationServerKey: Uint8Array<ArrayBuffer>
    }): Promise<PushSubscriptionLike>
  }
}

export interface PushEnvironment {
  support(): PushSupport
  /** 홈 화면에 추가한 앱이면 standalone, 브라우저 탭이면 browser. */
  displayMode(): 'standalone' | 'browser'
  /** 삼성 인터넷이면 true. 이 브라우저로 설치한 PWA 는 구독이 끝나지 않고 멈추는 기기가 있다. */
  samsungBrowser(): boolean
  permission(): NotificationPermission
  requestPermission(): Promise<NotificationPermission>
  getRegistration(): Promise<PushRegistrationLike | null>
  onMessage(listener: (data: unknown) => void): () => void
}

export function detectSupport(input: {
  userAgent: string
  platform: string
  maxTouchPoints: number
  standalone: boolean
  hasServiceWorker: boolean
  hasPushManager: boolean
  hasNotification: boolean
}): PushSupport {
  const ios =
    /iPhone|iPad|iPod/.test(input.userAgent) ||
    (input.platform === 'MacIntel' && input.maxTouchPoints > 1)
  // iOS 는 홈 화면에 추가한 앱에서만 푸시를 받을 수 있다.
  if (ios && !input.standalone) return 'ios-browser'
  if (
    !input.hasServiceWorker ||
    !input.hasPushManager ||
    !input.hasNotification
  )
    return 'unsupported'
  return 'supported'
}

const READY_TIMEOUT_MS = 10_000

function isStandalone(): boolean {
  return (
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    (typeof matchMedia === 'function' &&
      matchMedia('(display-mode: standalone)').matches)
  )
}

const browserEnvironment: PushEnvironment = {
  displayMode() {
    return isStandalone() ? 'standalone' : 'browser'
  },
  support() {
    const standalone = isStandalone()
    return detectSupport({
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      maxTouchPoints: navigator.maxTouchPoints ?? 0,
      standalone,
      hasServiceWorker: 'serviceWorker' in navigator,
      hasPushManager: typeof PushManager !== 'undefined',
      hasNotification: typeof Notification !== 'undefined',
    })
  },
  samsungBrowser() {
    return /SamsungBrowser/i.test(navigator.userAgent)
  },
  permission() {
    return Notification.permission
  },
  requestPermission() {
    return Notification.requestPermission()
  },
  async getRegistration() {
    if (!('serviceWorker' in navigator)) return null
    const registration = await navigator.serviceWorker.getRegistration('/')
    if (!registration) return null
    // 개발 서버의 MSW 워커를 푸시 워커로 착각하지 않는다.
    const isPushWorker = (worker: ServiceWorker | null | undefined) =>
      worker?.scriptURL.endsWith('/sw.js') === true
    if (registration.active)
      return isPushWorker(registration.active) ? registration : null
    if (!isPushWorker(registration.installing ?? registration.waiting))
      return null
    // 설치 직후에 눌렀으면 워커가 활성화될 때까지 잠깐 기다린다.
    let timer: ReturnType<typeof setTimeout> | undefined
    const ready = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), READY_TIMEOUT_MS)
      }),
    ])
    clearTimeout(timer)
    return isPushWorker(ready?.active) ? ready : null
  },
  onMessage(listener) {
    if (!('serviceWorker' in navigator)) return () => {}
    const handler = (event: MessageEvent) => listener(event.data)
    navigator.serviceWorker.addEventListener('message', handler)
    return () => navigator.serviceWorker.removeEventListener('message', handler)
  },
}

let current: PushEnvironment | null = null

export function getPushEnvironment(): PushEnvironment {
  return current ?? browserEnvironment
}

/** null 이면 브라우저 구현으로 돌아간다. */
export function setPushEnvironment(env: PushEnvironment | null): void {
  current = env
}
