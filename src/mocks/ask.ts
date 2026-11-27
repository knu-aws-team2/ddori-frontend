import { delay, http, HttpResponse, type RequestHandler } from 'msw'
import type { QaResponse } from '@/features/ask/api'
import { authenticateChild, problem } from '@/mocks/auth'

const ASK_DELAY_MS = import.meta.env.MODE === 'test' ? 0 : 600
const MAX_QUESTION_LENGTH = 200

const SOURCES = {
  earthquake: {
    title: '지진 국민행동요령',
    fileName: 'earthquake.md',
    sourceUrl:
      'https://www.safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?category=earthQuake&menuSn=4',
  },
  fire: {
    title: '화재 국민행동요령',
    fileName: 'fire.md',
    sourceUrl:
      'https://www.safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?category=fires&menuSn=4',
  },
  heavyRain: {
    title: '호우 국민행동요령',
    fileName: 'heavy-rain.md',
    sourceUrl:
      'https://www.safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?category=heavyRain&menuSn=4',
  },
} as const

// 도우미 Q&A(ASK-01) 목데이터. backend ChildQaController(POST /api/children/me/qa)와 같은 규칙으로 답한다.
// 모르는 질문은 지어내지 않고 어른에게 묻게 한다(QaResponse.NOT_GROUNDED_ANSWER).
const answers: { keywords: string[]; reply: QaResponse }[] = [
  {
    keywords: ['엘리베이터'],
    reply: {
      answer: '지진이나 불이 나면 엘리베이터는 타지 않아요. 계단으로 나가요.',
      grounded: true,
      sources: [
        {
          ...SOURCES.earthquake,
          quotes: [
            '건물 밖으로 나갈 때에는 계단을 이용하여 신속하게 이동합니다. (엘리베이터 사용 금지)',
          ],
        },
        {
          ...SOURCES.fire,
          quotes: [
            '대피할 때는 엘리베이터를 절대 이용하지 않고 계단을 통하여 지상으로 안전하게 대피합니다.',
          ],
        },
      ],
    },
  },
  {
    keywords: ['책상', '흔들', '지진'],
    reply: {
      answer: '땅이 흔들리면 책상 밑으로 들어가 다리를 꼭 잡아요.',
      grounded: true,
      sources: [
        {
          ...SOURCES.earthquake,
          quotes: [
            '지진으로 흔들리는 동안은 탁자 아래로 들어가 몸을 보호하고, 탁자 다리를 꼭 잡습니다.',
          ],
        },
      ],
    },
  },
  {
    keywords: ['물', '비', '잠긴', '호우'],
    reply: {
      answer: '물에 잠긴 길은 건너지 않아요. 물이 차오르면 높은 곳으로 가요.',
      grounded: true,
      sources: [
        {
          ...SOURCES.heavyRain,
          quotes: [
            '등산, 야영, 물놀이, 낚시 등을 멈추고 즉시 안전한 곳으로 이동합니다.',
          ],
        },
      ],
    },
  },
]

const notGrounded: QaResponse = {
  answer: '잘 모르겠어요. 확실하지 않은 내용은 가까운 어른에게 물어봐요.',
  grounded: false,
  sources: [],
}

export const askHandlers: RequestHandler[] = [
  http.post('/api/children/me/qa', async ({ request }) => {
    const auth = authenticateChild(request)
    if ('error' in auth) return auth.error

    let raw: unknown
    try {
      raw = await request.json()
    } catch {
      return problem(
        400,
        'INVALID_REQUEST_BODY',
        '요청 형식이 올바르지 않아요.',
      )
    }
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      return problem(
        400,
        'INVALID_REQUEST_BODY',
        '요청 형식이 올바르지 않아요.',
      )
    }
    const question =
      typeof (raw as { question?: unknown }).question === 'string'
        ? (raw as { question: string }).question.trim()
        : ''
    if (!question) {
      return problem(400, 'INVALID_INPUT', '입력값이 올바르지 않아요.', {
        errors: [{ field: 'question', message: '질문을 입력해 주세요.' }],
      })
    }
    if (question.length > MAX_QUESTION_LENGTH) {
      return problem(400, 'INVALID_INPUT', '입력값이 올바르지 않아요.', {
        errors: [{ field: 'question', message: '질문은 200자 이하여야 해요.' }],
      })
    }

    await delay(ASK_DELAY_MS)
    const hit = answers.find((a) =>
      a.keywords.some((k) => question.includes(k)),
    )
    return HttpResponse.json(hit?.reply ?? notGrounded)
  }),
]
