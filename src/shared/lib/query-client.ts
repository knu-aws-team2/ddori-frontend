import { QueryClient } from '@tanstack/react-query'

const MAX_RETRIES = 2

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // 4xx 는 다시 불러도 결과가 같으니 바로 오류를 보여 주는 규칙은 API 클라이언트(ApiError)와 함께 넣는다.
        retry: (failureCount) => failureCount < MAX_RETRIES,
      },
      mutations: {
        // 오프라인일 때 제출이 멈춰 있지 않고 바로 연결 오류를 보여 주게 한다.
        networkMode: 'always',
      },
    },
  })
}
