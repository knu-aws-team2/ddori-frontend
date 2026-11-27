// 응답이 끝난 재난 알림 화면(아이 K-04, 보호자 P-03)을 사용자가 "다 봤어요", "확인했어요"로 닫은 기록.
// 새로고침하거나 다른 탭에 갔다 와도 평상시 화면을 유지하려고 localStorage 에 둔다.
// 사생활 보호 모드처럼 localStorage 를 쓸 수 없으면 메모리에만 두고 앱은 계속 동작한다.
import { useSyncExternalStore } from 'react'

export type DismissedAlertScope = 'child' | 'guardian'

export const DISMISSED_ALERT_STORAGE_KEYS: Record<DismissedAlertScope, string> =
  {
    child: 'ddori.dismissedChildAlert',
    guardian: 'ddori.dismissedGuardianAlert',
  }

const STORAGE_KEYS = DISMISSED_ALERT_STORAGE_KEYS

// localStorage 에 쓰지 못했을 때만 쓰는 값. 쓰기에 성공하면 null 로 비운다.
const fallbacks: Record<DismissedAlertScope, string | null> = {
  child: null,
  guardian: null,
}

const listeners: Record<DismissedAlertScope, Set<() => void>> = {
  child: new Set(),
  guardian: new Set(),
}

function notify(scope: DismissedAlertScope) {
  for (const listener of listeners[scope]) listener()
}

export function getDismissedAlert(scope: DismissedAlertScope): string | null {
  if (fallbacks[scope] !== null) return fallbacks[scope]
  try {
    return window.localStorage.getItem(STORAGE_KEYS[scope])
  } catch {
    return fallbacks[scope]
  }
}

export function dismissAlert(
  scope: DismissedAlertScope,
  signature: string,
): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS[scope], signature)
    fallbacks[scope] = null
  } catch {
    fallbacks[scope] = signature
    try {
      window.localStorage.removeItem(STORAGE_KEYS[scope])
    } catch {
      // 지울 수 없어도 메모리 값을 먼저 쓰므로 넘어간다.
    }
  }
  notify(scope)
}

export function clearDismissedAlerts(): void {
  for (const scope of ['child', 'guardian'] as const) {
    fallbacks[scope] = null
    try {
      window.localStorage.removeItem(STORAGE_KEYS[scope])
    } catch {
      // 지울 수 없어도 메모리 값은 비웠으므로 넘어간다.
    }
    notify(scope)
  }
}

export function subscribeDismissedAlert(
  scope: DismissedAlertScope,
  listener: () => void,
): () => void {
  const key = STORAGE_KEYS[scope]
  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) {
      fallbacks[scope] = null
      listener()
    }
  }
  listeners[scope].add(listener)
  window.addEventListener('storage', onStorage)
  return () => {
    listeners[scope].delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

const subscribers: Record<
  DismissedAlertScope,
  (listener: () => void) => () => void
> = {
  child: (listener) => subscribeDismissedAlert('child', listener),
  guardian: (listener) => subscribeDismissedAlert('guardian', listener),
}

const snapshots: Record<DismissedAlertScope, () => string | null> = {
  child: () => getDismissedAlert('child'),
  guardian: () => getDismissedAlert('guardian'),
}

export function useDismissedAlert(scope: DismissedAlertScope): string | null {
  return useSyncExternalStore(subscribers[scope], snapshots[scope])
}
