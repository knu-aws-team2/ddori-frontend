import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { endSession } from '@/entities/session'

/** 토큰과 서버 상태 캐시를 지운다. 화면 이동은 경로 보호가 맡는다(보호자 로그인 화면이나 아이 로그인 화면). */
export function useLogout(): () => void {
  const queryClient = useQueryClient()
  return useCallback(() => {
    endSession()
    queryClient.clear()
  }, [queryClient])
}
