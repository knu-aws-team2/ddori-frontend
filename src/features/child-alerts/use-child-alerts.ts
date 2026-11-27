import { useQuery } from '@tanstack/react-query'
import { childAlertsQuery } from '@/entities/alert/api'
import { isApiError } from '@/shared/api/api-error'

/** 화면이 보이는 동안 목록을 다시 부르는 간격. 웹 푸시가 생기기 전까지 새 알림을 이렇게 받는다. */
export const ALERT_LIST_REFETCH_MS = 10_000

/** 다시 불러도 결과가 같은 인증 오류. 401 은 클라이언트가 토큰을 지우고 경로 보호가 로그인 화면으로 보낸다. */
export function isAuthError(error: unknown): boolean {
  return isApiError(error) && (error.status === 401 || error.status === 403)
}

/**
 * 아이 지역 알림 목록(최신순).
 * - 화면이 보이는 동안 10초마다 다시 부르고, 백그라운드 탭에서는 멈춘다.
 * - 화면으로 돌아오면 바로 다시 부른다. 불러온 지 한 주기가 안 됐으면 다른 화면이 붙어도 다시 부르지 않는다.
 * - 401, 403 이면 간격 조회도, 돌아올 때 조회도 멈춘다. 그 밖의 오류는 이전 목록을 두고 다음 차례에 다시 부른다.
 */
export function useChildAlerts() {
  return useQuery({
    ...childAlertsQuery(),
    // 화면 틀(ChildLayout)과 홈이 같은 목록을 함께 본다. 탭을 옮겨 새로 붙는 화면이 주기 사이에 또 부르지 않도록 한 주기 동안은 새 값으로 본다.
    staleTime: ALERT_LIST_REFETCH_MS,
    refetchInterval: (query) =>
      isAuthError(query.state.error) ? false : ALERT_LIST_REFETCH_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: (query) =>
      isAuthError(query.state.error) ? false : 'always',
  })
}
