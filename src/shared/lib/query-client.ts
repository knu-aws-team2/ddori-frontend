import { QueryClient } from '@tanstack/react-query'
import { isApiError } from '@/shared/api/api-error'

const MAX_RETRIES = 2

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // 4xx 는 다시 불러도 결과가 같으니 바로 오류를 보여 준다.
        retry: (failureCount, error) => {
          if (isApiError(error) && error.status !== null && error.status < 500)
            return false
          return failureCount < MAX_RETRIES
        },
      },
      mutations: {
        // 오프라인일 때 제출이 멈춰 있지 않고 바로 연결 오류를 보여 주게 한다.
        networkMode: 'always',
      },
    },
  })
}
