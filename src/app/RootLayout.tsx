import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Outlet, useNavigate } from 'react-router'
import { decodeAccessToken, homePathFor } from '@/entities/session'
import { getAccessToken, subscribeAccessToken } from '@/shared/api/access-token'
import { ErrorCode, hasErrorCode } from '@/shared/api/api-error'
import { subscribeApiErrors } from '@/shared/api/api-error-events'

/**
 * 토큰이 바뀌면(로그인, 로그아웃, 401, 다른 탭의 변경) 서버 상태 캐시를 비운다.
 * 이전 사용자의 응답이 다음 사용자 화면에 보이지 않게 한다.
 */
function useClearCacheOnTokenChange() {
  const queryClient = useQueryClient()
  useEffect(() => {
    let previous = getAccessToken()
    return subscribeAccessToken(() => {
      const next = getAccessToken()
      if (next === previous) return
      previous = next
      queryClient.clear()
    })
  }, [queryClient])
}

/**
 * 다른 역할의 API 를 불러 FORBIDDEN 을 받으면, 토큰은 두고 내 역할 화면으로 보낸다.
 * 화면마다 처리하지 않도록 조회와 변경(mutation), Query 밖 요청의 실패를 여기서 함께 본다.
 */
function useGoHomeOnForbidden() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  useEffect(() => {
    const handle = (error: unknown) => {
      if (!hasErrorCode(error, ErrorCode.FORBIDDEN)) return
      const session = decodeAccessToken(getAccessToken())
      if (session) void navigate(homePathFor(session.role), { replace: true })
    }
    const stopQueries = queryClient.getQueryCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error') {
        handle(event.action.error)
      }
    })
    const stopMutations = queryClient.getMutationCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error') {
        handle(event.action.error)
      }
    })
    // Query 밖의 요청(보호자 실시간 스트림)이 알린 오류.
    const stopOthers = subscribeApiErrors(handle)
    return () => {
      stopQueries()
      stopMutations()
      stopOthers()
    }
  }, [queryClient, navigate])
}

export function RootLayout() {
  useClearCacheOnTokenChange()
  useGoHomeOnForbidden()
  return <Outlet />
}
