import { useSyncExternalStore } from 'react'

// visibilitychange 는 document 에서 일어나 window 까지 올라온다. TanStack Query 의 focusManager 처럼 window 에서 듣는다.
function subscribe(listener: () => void): () => void {
  window.addEventListener('visibilitychange', listener)
  return () => window.removeEventListener('visibilitychange', listener)
}

/** 화면(탭)이 보이는지. 백그라운드 탭이면 false 다. 폴링을 멈출 때 쓴다. */
export function useDocumentVisible(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => document.visibilityState !== 'hidden',
    () => true,
  )
}
