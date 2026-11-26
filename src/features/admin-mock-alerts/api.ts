import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  adminKeys,
  adminMockAlertsQuery,
  sendMockDisasterMessage,
  type MockDisasterMessageRequest,
} from '@/entities/admin/api'

const PENDING_POLL_MS = 3_000

/**
 * 최근 모의 재난문자 목록을 조회한다.
 * 변환 중(PENDING)인 항목이 하나라도 있으면 3초마다 다시 조회해 완료 상태를 반영한다.
 */
export function useAdminMockAlerts() {
  return useQuery({
    ...adminMockAlertsQuery(),
    refetchInterval: (query) => {
      const items = query.state.data
      if (!items) return false
      return items.some((item) => item.conversionStatus === 'PENDING')
        ? PENDING_POLL_MS
        : false
    },
    refetchIntervalInBackground: false,
  })
}

/** 모의 재난문자 발송. 성공하면 최근 모의 알림 목록을 다시 불러온다. */
export function useSendMockAlert() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: MockDisasterMessageRequest) =>
      sendMockDisasterMessage(body),
    gcTime: 0,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: adminKeys.mockAlerts() }),
  })
}
