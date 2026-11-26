import { delay, http, HttpResponse, type RequestHandler } from 'msw'
import { handlers } from '@/mocks/handlers'

// 개발 서버에서 ?scenario=<이름> 으로 고르는 MSW 응답 묶음. 테스트에서는 server.use(...scenarios.<이름>) 로 고른다.
// 이름별 동작은 README 의 "MSW 시나리오" 표에 적는다.
export const scenarios = {
  default: handlers,
  // 모든 /api 요청이 끝나지 않는다.
  loading: [
    http.all('/api/*', async () => {
      await delay('infinite')
      return HttpResponse.json(null)
    }),
  ],
  // 목록 API 가 빈 목록을 돌려준다.
  empty: [
    http.get('/api/children/me/training/sections', () => HttpResponse.json([])),
    ...handlers,
  ],
  // 모든 /api 요청이 500(INTERNAL_ERROR)이다. 모양은 backend 의 ProblemDetail + code 와 같다.
  error: [
    http.all('/api/*', () =>
      HttpResponse.json(
        {
          status: 500,
          title: 'Internal Server Error',
          detail: '잠시 후 다시 시도해 주세요.',
          code: 'INTERNAL_ERROR',
        },
        {
          status: 500,
          headers: { 'Content-Type': 'application/problem+json' },
        },
      ),
    ),
  ],
  // 모든 /api 요청이 네트워크 오류로 끝난다.
  offline: [http.all('/api/*', () => HttpResponse.error())],
} satisfies Record<string, RequestHandler[]>

export type ScenarioName = keyof typeof scenarios

export function isScenarioName(name: string): name is ScenarioName {
  return Object.hasOwn(scenarios, name)
}
