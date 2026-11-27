interface Options {
  prod?: boolean
  container?: Pick<ServiceWorkerContainer, 'register'>
}

// 운영 빌드에서만 서비스 워커를 등록한다. 개발 서버는 MSW 의 워커를 쓴다.
export function registerServiceWorker({
  prod = import.meta.env.PROD,
  container = typeof navigator === 'undefined'
    ? undefined
    : navigator.serviceWorker,
}: Options = {}): void {
  if (!prod || !container) return
  const register = () => {
    // 등록에 실패해도 앱은 그대로 쓸 수 있다.
    void container.register('/sw.js', { scope: '/' }).catch(() => {})
  }
  // 첫 화면을 그린 뒤에 등록해서 precache 다운로드가 로딩과 겹치지 않게 한다.
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })
}
