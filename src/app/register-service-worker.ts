const DEFAULT_MIN_UPDATE_INTERVAL_MS = 60_000

type RegistrationLike = {
  update?: () => Promise<unknown>
}

type ContainerLike = {
  register: (
    scriptURL: string,
    options?: RegistrationOptions,
  ) => Promise<RegistrationLike | void>
  controller?: ServiceWorker | null
  addEventListener?: (type: 'controllerchange', listener: () => void) => void
  removeEventListener?: (type: 'controllerchange', listener: () => void) => void
}

interface Options {
  prod?: boolean
  container?: ContainerLike
  reload?: () => void
  now?: () => number
  isOnline?: () => boolean
  minUpdateIntervalMs?: number
}

// 운영 빌드에서만 서비스 워커를 등록한다. 개발 서버는 MSW 의 워커를 쓴다.
export function registerServiceWorker({
  prod = import.meta.env.PROD,
  container = typeof navigator === 'undefined'
    ? undefined
    : navigator.serviceWorker,
  reload = () => window.location.reload(),
  now = () => Date.now(),
  isOnline = () =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  minUpdateIntervalMs = DEFAULT_MIN_UPDATE_INTERVAL_MS,
}: Options = {}): () => void {
  if (!prod || !container) return () => {}

  let disposed = false
  let registration: RegistrationLike | undefined
  let lastCheckedAt = -Infinity
  let hadController = Boolean(container.controller)
  let reloading = false

  const checkForUpdate = () => {
    if (disposed || !registration?.update || !isOnline()) return
    const current = now()
    if (current - lastCheckedAt < minUpdateIntervalMs) return
    lastCheckedAt = current
    void Promise.resolve()
      .then(() => registration?.update?.())
      .catch(() => {})
  }

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') checkForUpdate()
  }

  const onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted) checkForUpdate()
  }

  const onControllerChange = () => {
    // 첫 설치(기존 컨트롤러 없음)에는 새로고침하지 않고, 이후 같은 세션의 업데이트부터 새로고침한다.
    if (!hadController) {
      hadController = true
      return
    }
    if (reloading) return
    reloading = true
    reload()
  }

  const register = () => {
    lastCheckedAt = now()
    // 등록에 실패해도 앱은 그대로 쓸 수 있다.
    void container
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        if (!disposed && reg) registration = reg
      })
      .catch(() => {})
  }

  container.addEventListener?.('controllerchange', onControllerChange)
  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('pageshow', onPageShow)

  // 첫 화면을 그린 뒤에 등록해서 precache 다운로드가 로딩과 겹치지 않게 한다.
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })

  return () => {
    disposed = true
    window.removeEventListener('load', register)
    document.removeEventListener('visibilitychange', onVisibilityChange)
    window.removeEventListener('pageshow', onPageShow)
    container.removeEventListener?.('controllerchange', onControllerChange)
  }
}
