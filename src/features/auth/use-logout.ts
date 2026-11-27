import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { endSession } from '@/entities/session'
import { releasePushSubscription } from '@/features/push/release'
import { getAccessToken } from '@/shared/api/access-token'

/** 토큰과 서버 상태 캐시를 지운다. 화면 이동은 경로 보호가 맡는다(보호자 로그인 화면이나 아이 로그인 화면). */
export function useLogout(): () => void {
  const queryClient = useQueryClient()
  return useCallback(() => {
    // 세션을 지우기 전에 토큰을 잡아 두고, 서버 구독 삭제는 기다리지 않는다.
    const token = getAccessToken()
    void releasePushSubscription(token)
    endSession()
    queryClient.clear()
  }, [queryClient])
}
