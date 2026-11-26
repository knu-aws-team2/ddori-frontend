import { delay, http, HttpResponse, type RequestHandler } from 'msw'
import { ensureLatestFailedAlert } from '@/mocks/alerts'
import { ensureLiveAlert, runLiveTimeline } from '@/mocks/guardian-alerts'
import {
  alertNotFound,
  authenticateChild,
  authenticateGuardian,
  emptyListHandlers,
  handlers,
  unauthorized,
} from '@/mocks/handlers'
import { sseResponse } from '@/mocks/sse'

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
  // 목록 API(지역 목록, 아이 알림 목록, 보호자 아이 상태)가 빈 목록을 돌려준다. 나머지는 default 와 같다.
  empty: [...emptyListHandlers, ...handlers],
  // 아이의 가장 최근 알림이 쉬운 말 변환에 실패한(FAILED) 알림이다. 기본 문장만 있고 단어 풀이가 없다.
  // 응답을 돌려주지 않으면 다음 핸들러(default)가 응답한다.
  'alert-failed': [
    http.all('/api/*', () => {
      ensureLatestFailedAlert()
    }),
    ...handlers,
  ],
  // 아이 응답("괜찮아요", "도와줘요")이 응답할 수 없는 알림(ALERT_NOT_FOUND)으로 실패한다. 목록과 상세는 default 와 같다.
  'reply-not-found': [
    http.put('/api/children/me/alerts/:alertId/reply', ({ request }) => {
      const auth = authenticateChild(request)
      if ('error' in auth) return auth.error
      return alertNotFound()
    }),
    ...handlers,
  ],
  // 보호자 아이 상태 맨 위에 응답 전인 새 지진 알림이 있고, 스트림을 열면 3초마다
  // 응답 없음(재알림 1번), 괜찮아요, 도와줘요(위치 있음), 위치만 바뀜 이벤트가 온다.
  'guardian-live': [
    http.all('/api/*', () => {
      ensureLiveAlert()
    }),
    http.get('/api/guardians/me/events', ({ request }) => {
      const auth = authenticateGuardian(request)
      if ('error' in auth) return auth.error
      return sseResponse(request, (sink) => {
        sink.send('connected', {})
        return runLiveTimeline(sink)
      })
    }),
    ...handlers,
  ],
  // 보호자 아이 상태 조회와 실시간 스트림이 401(UNAUTHORIZED)이다. 토큰을 지우고 로그인 화면으로 간다.
  'guardian-unauthorized': [
    http.get('/api/guardians/me/alerts', () => unauthorized()),
    http.get('/api/guardians/me/events', () => unauthorized()),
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
