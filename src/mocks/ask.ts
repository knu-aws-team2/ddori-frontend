import { delay, http, HttpResponse, type RequestHandler } from 'msw'
import type { AskAnswer } from '@/features/ask/api'

// 도우미 Q&A 목데이터. backend API(#38)가 없어 모양은 가정했다.
// 답은 학습 시드 해설(행동요령 근거)에서 골랐고, 모르는 질문은 지어내지 않고 어른에게 묻게 한다(ASK-01 결정).
const answers: { keywords: string[]; reply: AskAnswer }[] = [
  {
    keywords: ['엘리베이터'],
    reply: {
      answer: '지진이나 불이 나면 엘리베이터는 타지 않아요. 계단으로 나가요.',
      sources: ['국민행동요령 지진', '국민행동요령 화재'],
    },
  },
  {
    keywords: ['책상', '흔들'],
    reply: {
      answer: '땅이 흔들리면 책상 밑으로 들어가 다리를 꼭 잡아요.',
      sources: ['국민행동요령 지진'],
    },
  },
  {
    keywords: ['물', '비', '잠긴'],
    reply: {
      answer: '물에 잠긴 길은 건너지 않아요. 물이 차오르면 높은 곳으로 가요.',
      sources: ['국민행동요령 호우'],
    },
  },
]

const unknown: AskAnswer = {
  answer: '그건 또또도 확실하지 않아요. 가까운 어른에게 물어봐요.',
  sources: [],
}

export const askHandlers: RequestHandler[] = [
  http.post('/api/children/me/questions', async ({ request }) => {
    const { question } = (await request.json()) as { question: string }
    await delay(600)
    const hit = answers.find((a) =>
      a.keywords.some((k) => question.includes(k)),
    )
    return HttpResponse.json(hit?.reply ?? unknown)
  }),
]
