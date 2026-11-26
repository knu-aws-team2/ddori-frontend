// access token 저장소. 앱을 다시 열어도 로그인이 유지되도록 localStorage 에 둔다.
// 사생활 보호 모드처럼 localStorage 를 쓸 수 없으면 메모리에만 두고 앱은 계속 동작한다.
// 토큰 값은 로그에 남기지 않는다.

const STORAGE_KEY = 'ddori.accessToken'

// localStorage 에 쓰지 못했을 때만 쓰는 값. 쓰기에 성공하면 비운다.
let fallbackToken: string | null = null
const listeners = new Set<() => void>()

function notify() {
  for (const listener of listeners) listener()
}

export function getAccessToken(): string | null {
  // 메모리 값이 있으면 쓰기에 실패한 최신 토큰이므로 저장소의 옛 값보다 먼저 쓴다.
  if (fallbackToken !== null) return fallbackToken
  try {
    return window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return fallbackToken
  }
}

export function setAccessToken(token: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, token)
    fallbackToken = null
  } catch {
    fallbackToken = token
    try {
      // 저장소에 남은 옛 토큰이 되살아나지 않게 지운다.
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      // 지울 수 없어도 메모리 값을 먼저 쓰므로 넘어간다.
    }
  }
  notify()
}

export function clearAccessToken(): void {
  fallbackToken = null
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // 지울 수 없어도 메모리 값은 비웠으므로 넘어간다.
  }
  notify()
}

/**
 * 토큰이 바뀌면 listener 를 부른다. 같은 탭의 변경과 다른 탭의 변경(storage 이벤트)을 모두 받는다.
 * useSyncExternalStore 의 subscribe 로 쓸 수 있다.
 */
export function subscribeAccessToken(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    // key 가 null 이면 다른 탭에서 localStorage.clear() 를 부른 경우다.
    if (event.key === STORAGE_KEY || event.key === null) listener()
  }
  listeners.add(listener)
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

/** 테스트에서 다른 탭의 변경을 흉내 낼 때 쓰는 키. */
export const ACCESS_TOKEN_STORAGE_KEY = STORAGE_KEY
