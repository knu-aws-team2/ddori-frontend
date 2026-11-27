import { paths } from '@/shared/lib/paths'

/** 가장 최근 알림 상세를 보는 상태. open 은 응답 전이거나(myReply 없음) 응답 여부를 몰라 안전 쪽으로 보는 경우(오류, 오프라인)다. */
export type RedirectDetail = 'loading' | 'notFound' | 'replied' | 'open'

export type AlertRedirectAction = 'redirect' | 'mark' | 'none'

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
  if (pathname === paths.childHome || pathname === `${paths.childHome}/`) {
    return 'mark'
  }
  return 'redirect'
}
