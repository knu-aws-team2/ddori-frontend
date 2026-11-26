import { useSearchParams } from 'react-router'

/**
 * 재난 중이면 학습을 잠근다(K-07). 재난 중인지 아는 방법은 아직 정하지 않았다.
 * 알림 API(#52)와 맞추기 전까지는 개발 서버에서 `?locked=1` 로만 잠금 화면을 본다.
 */
export function useLearningLock(): boolean {
  const [params] = useSearchParams()
  return import.meta.env.DEV && params.get('locked') === '1'
}
