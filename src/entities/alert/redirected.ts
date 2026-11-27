// 새 재난 알림이 와서 아이를 홈(K-02 알림 화면)으로 보낸 기록. 알림 id 하나만 둔다.
// 같은 알림으로 다시 끌려오지 않도록 새로고침해도 남게 localStorage 에 두고,
// 쓸 수 없으면(사생활 보호 모드 등) 메모리에만 둔다. 토큰이 바뀔 때와 테스트마다 비운다.
import { useSyncExternalStore } from 'react'

export const REDIRECTED_ALERT_STORAGE_KEY = 'ddori.childAlertRedirected'

// localStorage 에 쓰지 못했을 때만 쓰는 값. 쓰기에 성공하면 null 로 비운다.
let fallback: number | null = null
const listeners = new Set<() => void>()

function notify() {
  for (const listener of listeners) listener()
}

function parse(value: string | null): number | null {
  if (value === null) return null
  const id = Number(value)
  return Number.isInteger(id) ? id : null
}

export function getRedirectedAlert(): number | null {
  if (fallback !== null) return fallback
  try {
    return parse(window.localStorage.getItem(REDIRECTED_ALERT_STORAGE_KEY))
  } catch {
    return fallback
  }
}

export function markAlertRedirected(alertId: number): void {
  try {
    window.localStorage.setItem(REDIRECTED_ALERT_STORAGE_KEY, String(alertId))
    fallback = null
  } catch {
    fallback = alertId
    try {
      window.localStorage.removeItem(REDIRECTED_ALERT_STORAGE_KEY)
    } catch {
      // 지울 수 없어도 메모리 값을 먼저 쓰므로 넘어간다.
    }
  }
  notify()
}

export function clearRedirectedAlert(): void {
  fallback = null
  try {
    window.localStorage.removeItem(REDIRECTED_ALERT_STORAGE_KEY)
  } catch {
    // 지울 수 없어도 메모리 값은 비웠으므로 넘어간다.
  }
  notify()
}

function subscribe(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === REDIRECTED_ALERT_STORAGE_KEY || event.key === null) {
      fallback = null
      listener()
    }
  }
  listeners.add(listener)
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function useRedirectedAlert(): number | null {
  return useSyncExternalStore(subscribe, getRedirectedAlert)
}
