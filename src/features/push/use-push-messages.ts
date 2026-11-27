import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { alertKeys } from '@/entities/alert/api'
import { PUSH_TYPES, safePushUrl } from '@/entities/push/payload'
import { decodeAccessToken } from '@/entities/session'
import { getAccessToken } from '@/shared/api/access-token'
import { getPushEnvironment } from './environment'

/** 서비스 워커가 알려 준 푸시와 알림 클릭에 화면을 맞춘다. */
export function usePushMessages(): void {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  useEffect(() => {
    return getPushEnvironment().onMessage((data) => {
      if (typeof data !== 'object' || data === null) return
      const message = data as Record<string, unknown>
      if (message.kind === 'ddori:navigate') {
        if (typeof message.url === 'string')
          void navigate(safePushUrl(message.url))
        return
      }
      if (message.kind !== 'ddori:push') return
      const { type, alertId } = message
      if (
        !PUSH_TYPES.some((t) => t === type) ||
        typeof alertId !== 'number' ||
        !Number.isInteger(alertId)
      )
        return
      // 역할은 받은 시점의 토큰으로 본다.
      const role = decodeAccessToken(getAccessToken())?.role
      if (role === 'CHILD') {
        void queryClient.invalidateQueries({ queryKey: alertKeys.childList() })
        void queryClient.invalidateQueries({
          queryKey: alertKeys.childDetail(alertId),
        })
      } else if (role === 'GUARDIAN') {
        void queryClient.invalidateQueries({
          queryKey: alertKeys.guardianList(),
        })
      }
    })
  }, [queryClient, navigate])
}
