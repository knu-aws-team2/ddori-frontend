import { paths } from '@/shared/lib/paths'

/** 가장 최근 알림 상세를 보는 상태. paused 는 데이터도 오류도 없이 오프라인으로 멈춘 것이다. open 은 응답 전이거나(myReply 없음) 응답 여부를 몰라 안전 쪽으로 보는 경우(오류, 오프라인)다. */
export type RedirectDetail =
  'loading' | 'notFound' | 'replied' | 'open' | 'paused'

export type AlertRedirectAction = 'redirect' | 'mark' | 'none'

const isHome = (pathname: string) =>
  pathname === paths.childHome || pathname === `${paths.childHome}/`

/**
 * 새 재난 알림이 왔을 때 무엇을 할지 고른다.
 * - redirect: 아이를 홈(알림 화면)으로 보낸다.
 * - mark: 이미 홈에 있다. 홈에서 본 알림으로 기록만 남긴다.
 * - none: 아무것도 하지 않는다.
 */
export function decideAlertRedirect(input: {
  pathname: string
  latestId: number | null
  detail: RedirectDetail
  redirectedId: number | null
}): AlertRedirectAction {
  const { pathname, latestId, detail, redirectedId } = input
  if (latestId === null) return 'none'
  if (detail === 'loading' || detail === 'notFound' || detail === 'replied') {
    return 'none'
  }
  if (redirectedId === latestId) return 'none'
  // 오프라인으로 상세가 멈춰 있다. 홈은 아직 알림을 그리지 못했으니 본 것으로 치지 않고 기다린다.
  if (detail === 'paused' && isHome(pathname)) return 'none'
  if (isHome(pathname)) return 'mark'
  return 'redirect'
}
