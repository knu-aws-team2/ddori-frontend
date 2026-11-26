import type { ApiError } from '@/shared/api/api-error'

// TanStack Query 밖에서 난 API 오류를 앱 공통 처리(app/RootLayout 의 403 처리)에 알린다.
// 조회와 변경(mutation)의 오류는 Query 캐시로 알 수 있어 여기를 거치지 않는다.

type Listener = (error: ApiError) => void

const listeners = new Set<Listener>()

export function reportApiError(error: ApiError): void {
  for (const listener of listeners) listener(error)
}

export function subscribeApiErrors(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
