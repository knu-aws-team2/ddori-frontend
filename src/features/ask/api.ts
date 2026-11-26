import { useMutation } from '@tanstack/react-query'
import { apiClient, callApi } from '@/shared/api/client'
import type { components } from '@/shared/api/schema'

export type QaRequest = components['schemas']['QaRequest']
export type QaResponse = components['schemas']['QaResponse']
export type QaSource = components['schemas']['QaSource']

/**
 * 아이 토큰으로 또또에게 질문한다(ASK-01).
 * 질문과 답변은 서버에 저장하지 않는다. 근거가 없으면 200으로 grounded=false 와 빈 sources 를 돌려준다.
 */
export function askToto(question: string): Promise<QaResponse> {
  return callApi(() =>
    apiClient.POST('/api/children/me/qa', {
      body: { question },
    }),
  )
}

export function useAskToto() {
  return useMutation({
    mutationFn: (question: string) => askToto(question),
    gcTime: 0,
  })
}
