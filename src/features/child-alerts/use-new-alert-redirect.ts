import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { childAlertQuery } from '@/entities/alert/api'
import { pickLatestAlert } from '@/entities/alert/latest'
import {
  markAlertRedirected,
  useRedirectedAlert,
} from '@/entities/alert/redirected'
import {
  decideAlertRedirect,
  type RedirectDetail,
} from '@/features/child-alerts/alert-redirect'
import { useChildAlerts } from '@/features/child-alerts/use-child-alerts'
import { ErrorCode, hasErrorCode } from '@/shared/api/api-error'
import { paths } from '@/shared/lib/paths'

/** 개발 서버의 `?locked=0` 은 재난 중에도 학습을 열어 보려는 것이라 이 이동도 건너뛴다. */
function skippedByDevOverride(params: URLSearchParams): boolean {
  return import.meta.env.DEV && params.get('locked') === '0'
}

/**
 * 새 재난 알림(가장 최근 알림이 아직 응답 전)이 오면 아이가 어느 화면에 있든 홈(K-02 알림 화면)으로 보낸다.
 * - 알림 목록은 홈과 같은 조회(10초마다)를 쓴다. 최근 알림의 응답 여부는 상세로 본다.
 * - 알림마다 한 번만 보낸다. 보낸(또는 홈에서 본) 알림은 기록하므로, 홈에서 다른 탭으로 가도 끌려오지 않는다.
 * - 상세를 못 불러오면(오류, 오프라인) 응답 여부를 몰라 안전 쪽으로 보낸다. 목록을 못 불러오면 보내지 않는다.
 */
export function useNewAlertRedirect(): void {
  const [params] = useSearchParams()
  const skip = skippedByDevOverride(params)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const redirectedId = useRedirectedAlert()

  const list = useChildAlerts()
  const latestId = pickLatestAlert(list.data)?.id ?? null

  const detail = useQuery({
    ...childAlertQuery(latestId ?? 0),
    enabled: !skip && latestId !== null,
  })

  let detailState: RedirectDetail = 'open'
  if (hasErrorCode(detail.error, ErrorCode.ALERT_NOT_FOUND)) {
    detailState = 'notFound'
  } else if (detail.data) {
    detailState = detail.data.myReply ? 'replied' : 'open'
  } else if (detail.isPending && detail.fetchStatus === 'fetching') {
    detailState = 'loading'
  } else if (detail.fetchStatus === 'paused' && !detail.isError) {
    detailState = 'paused'
  }

  const action = skip
    ? 'none'
    : decideAlertRedirect({
        pathname,
        latestId,
        detail: detailState,
        redirectedId,
      })

  useEffect(() => {
    if (action === 'none' || latestId === null) return
    markAlertRedirected(latestId)
    if (action === 'redirect') void navigate(paths.childHome, { replace: true })
  }, [action, latestId, navigate])
}
