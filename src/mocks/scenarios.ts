import {
  delay,
  http,
  HttpResponse,
  passthrough,
  type RequestHandler,
} from 'msw'
import { ensureLatestAlert, type MockAlert } from '@/mocks/alerts'
import { authenticateAdmin } from '@/mocks/admin'
import {
  authenticate,
  authenticateChild,
  authenticateGuardian,
  problem,
  unauthorized,
} from '@/mocks/auth'
import { prepareLiveScenario, runLiveTimeline } from '@/mocks/guardian-alerts'
import {
  alertNotFound,
  childVoiceHandler,
  emptyListHandlers,
  handlers,
} from '@/mocks/handlers'
import { sseResponse } from '@/mocks/sse'
import {
  tmapErrorHandlers,
  tmapLoadingHandlers,
  tmapOfflineHandlers,
} from '@/mocks/tmap'
import { mp3Response } from '@/mocks/voice'

// 개발 서버에서 ?scenario=<이름> 으로 고르는 MSW 응답 묶음. 테스트에서는 server.use(...scenarios.<이름>) 로 고른다.
// 이름별 동작은 README 의 "MSW 시나리오" 표에 적는다.
type LatestAlert = Parameters<typeof ensureLatestAlert>[0]

const NO_TERMS = { easyMessage: '', terms: [] } satisfies MockAlert['converted']

// 요청이 올 때마다 가장 최근 알림을 (한 번만) 더하고, 응답은 default 핸들러에 맡긴다.
function withLatestAlert(
  alert: LatestAlert,
  overrides: RequestHandler[] = [],
): RequestHandler[] {
  return [
    http.all('/api/*', () => {
      ensureLatestAlert(alert)
    }),
    ...overrides,
    ...handlers,
  ]
}

const doneAlert = (
  id: number,
  disasterType: string,
  originalMessage: string,
  easyMessage: string,
): LatestAlert => ({
  id,
  disasterType,
  emergencyStep: '긴급재난',
  originalMessage,
  conversionStatus: 'DONE',
  converted: { easyMessage, terms: [] },
  pendingReadsLeft: null,
})

// 음성 시나리오가 쓰는 알림이다. 30번은 alert-arrives 가 쓰므로 겹치지 않게 31번이다.
const VOICE_ALERT = doneAlert(
  31,
  '지진',
  '[대구광역시] 북구 일대 지진 발생. 낙하물에 유의하고 넓은 곳으로 대피하세요.',
  // 원문의 "낙하물에 유의", "넓은 곳으로 대피"만 옮긴다. 원문에 없는 행동은 넣지 않는다(#156, SYSTEM-02)
  '땅이 흔들려요. 떨어지는 물건을 조심하고 넓은 곳으로 가요.',
)

// 아이와 보호자의 알림 목록만 비운다. 두 홈이 평상시가 된다.
const noAlertHandlers: RequestHandler[] = [
  http.get('/api/children/me/alerts', ({ request }) => {
    const auth = authenticateChild(request)
    if ('error' in auth) return auth.error
    return HttpResponse.json([])
  }),
  http.get('/api/guardians/me/alerts', ({ request }) => {
    const auth = authenticateGuardian(request)
    if ('error' in auth) return auth.error
    return HttpResponse.json([])
  }),
]

/** alert-arrives: 아이 알림 목록이 처음 이 시간 동안 비어 있다가 응답 전 새 알림이 생긴다. */
const ALERT_ARRIVES_AFTER_MS = 12_000

// 처음 목록 요청(0초) 시각부터 센다. 목록은 10초마다 다시 부르므로 10초 때는 아직 비어 있고, 20초쯤 때 새 알림이 보인다.
// 시간이 지나면 새 알림을 한 번만 더하고, 응답은 default 핸들러에 맡긴다.
let alertArrivesStartedAt: number | null = null

/** alert-arrives 의 시작 시각을 비운다. 다음 목록 요청부터 다시 센다(테스트마다 부른다). */
export function resetAlertArrives(): void {
  alertArrivesStartedAt = null
}

function alertArrivesHandlers(): RequestHandler[] {
  return [
    http.get('/api/children/me/alerts', ({ request }) => {
      const auth = authenticateChild(request)
      if ('error' in auth) return auth.error
      alertArrivesStartedAt ??= Date.now()
      if (Date.now() - alertArrivesStartedAt < ALERT_ARRIVES_AFTER_MS) {
        return HttpResponse.json([])
      }
      ensureLatestAlert(
        doneAlert(
          30,
          '호우',
          '[대구광역시] 호우경보가 발효되었습니다. 안전한 곳으로 대피하세요.',
          '비가 아주 많이 와요. 물가에 가지 말고 안전한 곳에 있어요.',
        ),
      )
    }),
    ...handlers,
  ]
}

export const scenarios = {
  default: handlers,
  // 모든 /api 요청과 TMAP 보행자 경로 요청이 끝나지 않는다.
  loading: [
    ...tmapLoadingHandlers,
    http.all('/api/*', async () => {
      await delay('infinite')
      return HttpResponse.json(null)
    }),
  ],
  // 목록 API(지역 목록, 아이 알림 목록, 학습 섹션, 보호자 아이 상태)가 빈 목록을 돌려준다. 나머지는 default 와 같다.
  empty: [...emptyListHandlers, ...handlers],
  // 아이 알림 목록이 첫 조회부터 12초 동안 비어 있다가, 그 뒤 응답 전 호우 알림(30번)이 생긴다(목록을 10초마다 부르므로 보이는 때는 약 20초 뒤).
  // 어느 화면에서든 홈으로 바뀌는지 본다. 홈으로 한 번 보내면 기록이 남으니, 다시 보려면 로그아웃하거나 localStorage `ddori.childAlertRedirected` 를 지운다.
  'alert-arrives': alertArrivesHandlers(),
  // 아이의 가장 최근 알림이 쉬운 말 변환에 실패한(FAILED) 알림이다. 기본 문장만 있고 단어 풀이가 없다.
  // 응답을 돌려주지 않으면 다음 핸들러(default)가 응답한다. (alert-water 부터 alert-no-cards 까지도 같다.)
  'alert-failed': withLatestAlert({
    id: 8,
    disasterType: '호우',
    emergencyStep: '긴급재난',
    originalMessage:
      '[대구광역시] 북구 일대 시간당 50mm 이상 강한 비. 하천변, 지하차도 이용을 자제하세요.',
    conversionStatus: 'FAILED',
    converted: NO_TERMS,
    pendingReadsLeft: null,
  }),
  // 아이의 가장 최근 알림이 호우(WATER 묶음, 카드 9장), 화재(FIRE, 8장), 폭염(HEAT, 8장), 미세먼지(묶음 없음, 카드 0장)다. 변환은 끝났다(DONE).
  'alert-water': withLatestAlert(
    doneAlert(
      20,
      '호우',
      '[대구광역시] 북구 일대 호우경보 발효. 하천변과 지하차도 이용을 자제하세요.',
      '비가 아주 많이 와요. 물가에 가지 말고 안전한 곳에 있어요.',
    ),
  ),
  'alert-fire': withLatestAlert(
    doneAlert(
      21,
      '화재',
      '[대구광역시] 북구 일대 화재 발생. 인근 주민은 창문을 닫고 안전에 유의 바랍니다.',
      '근처에 불이 났어요. 어른 말을 잘 듣고 안전한 곳으로 가요.',
    ),
  ),
  'alert-heat': withLatestAlert(
    doneAlert(
      22,
      '폭염',
      '[대구광역시] 북구 일대 폭염경보 발효. 야외활동을 자제하고 물을 충분히 마시세요.',
      '아주 더운 날이에요. 물을 자주 마시고 그늘에서 쉬어요.',
    ),
  ),
  'alert-no-cards': withLatestAlert(
    doneAlert(
      23,
      '미세먼지',
      '[환경부] 대구 북구 미세먼지 농도가 매우 높습니다. 외출 시 마스크를 착용하세요.',
      '공기가 많이 나빠요. 밖에 나갈 때 마스크를 써요.',
    ),
  ),
  // 아이 응답("괜찮아요", "도와줘요")이 응답할 수 없는 알림(ALERT_NOT_FOUND)으로 실패한다. 목록과 상세는 default 와 같다.
  'reply-not-found': [
    http.put('/api/children/me/alerts/:alertId/reply', ({ request }) => {
      const auth = authenticateChild(request)
      if ('error' in auth) return auth.error
      return alertNotFound()
    }),
    ...handlers,
  ],
  // 소리로 듣기(음성) 시나리오. 아이의 가장 최근 알림이 지진 알림(31번)이다. 음성 API 만 다르고 나머지는 default 와 같다.
  // 서버 음성(Polly)이 정상이다. 소리 없는 MP3 를 돌려준다.
  'voice-polly': withLatestAlert(VOICE_ALERT, [
    childVoiceHandler(() => mp3Response()),
  ]),
  // 서버 음성이 502(VOICE_SYNTHESIS_FAILED)로 실패한다. 브라우저 음성으로 읽는다.
  'voice-failed': withLatestAlert(VOICE_ALERT, [
    childVoiceHandler(() =>
      problem(502, 'VOICE_SYNTHESIS_FAILED', '음성을 만들지 못했어요.'),
    ),
  ]),
  // 서버 음성이 3초 뒤에 온다. 버튼의 만드는 중 상태를 본다.
  'voice-slow': withLatestAlert(VOICE_ALERT, [
    childVoiceHandler(async () => {
      await delay(3000)
      return mp3Response()
    }),
  ]),
  // 재난 알림 그림(toto-evacuate)이 3초 뒤에 온다(#146). 그림을 다 받기 전에는 원만 보이고, 받으면 또또가 나타난다.
  // 아이 화면에 들어오면 그림을 미리 받기 시작하므로, 첫 화면부터 알림인 이 시나리오에서만 늦게 보인다.
  // 개발 서버는 /src/shared/assets/..., 빌드는 /assets/toto-evacuate-<hash>.png 로 요청해서 이름으로 잡는다.
  'hero-image-slow': withLatestAlert(VOICE_ALERT, [
    http.get(/toto-evacuate[^/]*\.png$/, async () => {
      await delay(3000)
      return passthrough()
    }),
  ]),
  // 서버 음성이 503(기본)이고 브라우저 음성도 없다. 버튼이 숨는다. 브라우저 환경은 가짜 환경이 정한다.
  'voice-unsupported': withLatestAlert(VOICE_ALERT),
  // 보호자 아이 상태가 비어 있는 대기(P-01)에서 시작한다. 스트림을 열면 3초마다
  // 새 지진 알림(alert-received, 응답대기 P-02로 바뀜), 응답 없음(재알림 1번), 괜찮아요, 도와줘요(위치 있음), 위치만 바뀜 이벤트가 온다.
  'guardian-live': [
    http.all('/api/*', () => {
      prepareLiveScenario()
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
  // 관리자 문제 후보 만들기가 502(QUESTION_GENERATION_FAILED)로 실패한다. 나머지는 default 와 같다.
  'admin-generate-failed': [
    http.post('/api/admin/training/question-candidates', ({ request }) => {
      const auth = authenticateAdmin(request)
      if ('error' in auth) return auth.error
      return problem(
        502,
        'QUESTION_GENERATION_FAILED',
        '문제를 만들지 못했어요. 잠시 후 다시 시도해 주세요.',
      )
    }),
    ...handlers,
  ],
  // 관리자 레슨 저장이 422(INVALID_QUESTION)다. 두 번째 문제의 근거 원문을 찾지 못했다고 답한다.
  'admin-save-rejected': [
    http.post('/api/admin/training/lessons', async ({ request }) => {
      const auth = authenticateAdmin(request)
      if ('error' in auth) return auth.error
      const body = (await request.json().catch(() => null)) as {
        questions?: { type?: string }[]
      } | null
      return problem(
        422,
        'INVALID_QUESTION',
        '검증을 통과하지 못한 문제가 있어요.',
        {
          rejections: [
            {
              index: 1,
              type: body?.questions?.[1]?.type ?? null,
              reason: 'SOURCE_QUOTE_NOT_FOUND',
            },
          ],
        },
      )
    }),
    ...handlers,
  ],
  // 푸시 화면 시나리오. 카드는 평상시 홈에만 있으므로 알림 목록만 비우고 나머지는 default 와 같다.
  // 브라우저 환경(권한, iOS 브라우저, 미지원)은 가짜 환경이 정한다.
  'push-granted': [...noAlertHandlers, ...handlers],
  'push-denied': [...noAlertHandlers, ...handlers],
  'push-denied-app': [...noAlertHandlers, ...handlers],
  'push-ios-browser': [...noAlertHandlers, ...handlers],
  'push-unsupported': [...noAlertHandlers, ...handlers],
  'push-samsung': [...noAlertHandlers, ...handlers],
  // 푸시 공개키가 503(PUSH_UNAVAILABLE)이다. 서버에 VAPID 키가 없는 상태다.
  'push-unavailable': [
    http.get('/api/push/public-key', ({ request }) => {
      const auth = authenticate(request, ['CHILD', 'GUARDIAN'])
      if ('error' in auth) return auth.error
      return problem(
        503,
        'PUSH_UNAVAILABLE',
        '지금은 알림을 켤 수 없어요. 잠시 후 다시 시도해 주세요.',
      )
    }),
    ...noAlertHandlers,
    ...handlers,
  ],
  // 푸시 구독 저장이 500(INTERNAL_ERROR)이다.
  'push-error': [
    http.put('/api/push/subscriptions', ({ request }) => {
      const auth = authenticate(request, ['CHILD', 'GUARDIAN'])
      if ('error' in auth) return auth.error
      return problem(500, 'INTERNAL_ERROR', '잠시 후 다시 시도해 주세요.')
    }),
    ...noAlertHandlers,
    ...handlers,
  ],
  // 모든 /api 요청이 500(INTERNAL_ERROR)이다. 모양은 backend 의 ProblemDetail + code 와 같다. TMAP 보행자 경로도 500 이다.
  error: [
    ...tmapErrorHandlers,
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
  // 모든 /api 요청과 TMAP 보행자 경로 요청이 네트워크 오류로 끝난다.
  offline: [
    ...tmapOfflineHandlers,
    http.all('/api/*', () => HttpResponse.error()),
  ],
} satisfies Record<string, RequestHandler[]>

export type ScenarioName = keyof typeof scenarios

export function isScenarioName(name: string): name is ScenarioName {
  return Object.hasOwn(scenarios, name)
}
