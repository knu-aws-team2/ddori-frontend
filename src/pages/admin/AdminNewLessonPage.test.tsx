import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { routes } from '@/app/routes'
import type { AdminLessonCreateRequest } from '@/entities/admin/api'
import { problem } from '@/mocks/auth'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { adminToken } from '@/mocks/token'
import { setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

const Q = {
  ox1: '지진이 나서 흔들릴 때는 엘리베이터를 타고 빨리 내려가요.',
  ox2: '엘리베이터 안에서 흔들리면 모든 층 버튼을 눌러요.',
  choice: '엘리베이터 안에서 지진이 나면 가장 먼저 무엇을 해야 할까요?',
  ordering: '엘리베이터 안에서 지진이 났을 때 할 일을 차례로 골라요.',
}

function renderNewLesson(path = '/admin/sections/1/new-lesson') {
  setAccessToken(adminToken())
  return renderWithProviders(routes, { initialEntries: [path] })
}

async function heading() {
  return screen.findByRole('heading', {
    level: 1,
    name: '레슨 만들기: 흔들흔들! 지진에서 살아남기',
  })
}

function card(question: string) {
  return screen.getByRole('article', { name: question })
}

/** 추천 주제를 고르고 기본 문제 수(OX 2, 객관식 2, 순서 1)로 후보를 만든다. */
async function generateDefault(user: ReturnType<typeof userEvent.setup>) {
  await heading()
  await user.click(
    await screen.findByRole('button', {
      name: '지진 - 엘리베이터에 있을 경우',
    }),
  )
  await user.click(screen.getByRole('button', { name: /AI 문제 후보 만들기/ }))
  await screen.findByRole('article', { name: Q.ox1 })
}

async function acceptAll(user: ReturnType<typeof userEvent.setup>) {
  for (const question of [Q.ox1, Q.ox2, Q.choice, Q.ordering]) {
    await user.click(
      within(card(question)).getByRole('button', { name: '수락하기' }),
    )
  }
}

describe('AdminNewLessonPage (/admin/sections/:sectionId/new-lesson)', () => {
  it('섹션 이름과 추가될 단계, 추천 주제, 빈 후보 상태를 보여 준다', async () => {
    renderNewLesson()

    await heading()
    expect(screen.getByText('4단계로 추가돼요')).toBeInTheDocument()
    expect(
      await screen.findByText('지진 행동요령 원문 소제목 10개 중 미사용 10개'),
    ).toBeInTheDocument()
    expect(screen.getByText('아직 만든 후보가 없어요')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '레슨 저장하기 (0 / 4)' }),
    ).toBeDisabled()
    // 추천 주제는 8개까지 먼저 보여 주고 나머지는 펼쳐 본다.
    const list = screen.getByRole('list', { name: '추천 주제' })
    expect(
      within(list).getAllByRole('button', { pressed: false }),
    ).toHaveLength(8)
  })

  it('추천 주제를 고르면 주제와 제목 초안을 채우고, 관리자가 고친 제목은 덮어쓰지 않는다', async () => {
    const user = userEvent.setup()
    renderNewLesson()
    await heading()

    await user.click(
      await screen.findByRole('button', {
        name: '지진 - 엘리베이터에 있을 경우',
      }),
    )
    expect(screen.getByLabelText('레슨 주제')).toHaveValue(
      '지진 - 엘리베이터에 있을 경우',
    )
    expect(screen.getByLabelText('레슨 제목')).toHaveValue(
      '엘리베이터에 있을 경우',
    )
    expect(
      screen.getByRole('button', { name: '지진 - 엘리베이터에 있을 경우' }),
    ).toHaveAttribute('aria-pressed', 'true')

    await user.clear(screen.getByLabelText('레슨 제목'))
    await user.type(screen.getByLabelText('레슨 제목'), '엘리베이터에 있을 때')
    await user.click(
      screen.getByRole('button', { name: '지진 - 학교에 있을 경우' }),
    )
    expect(screen.getByLabelText('레슨 주제')).toHaveValue(
      '지진 - 학교에 있을 경우',
    )
    expect(screen.getByLabelText('레슨 제목')).toHaveValue(
      '엘리베이터에 있을 때',
    )
  })

  it('주제 없이 후보를 만들면 요청하지 않고 주제 칸에 오류를 보여 준다', async () => {
    const user = userEvent.setup()
    let requested = false
    server.use(
      http.post('/api/admin/training/question-candidates', () => {
        requested = true
        return HttpResponse.json({})
      }),
    )
    renderNewLesson()
    await heading()

    await user.click(
      screen.getByRole('button', { name: /AI 문제 후보 만들기/ }),
    )

    expect(screen.getByLabelText('레슨 주제')).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    expect(screen.getByText('레슨 주제를 입력해 주세요.')).toBeInTheDocument()
    expect(screen.getByLabelText('레슨 주제')).toHaveFocus()
    expect(requested).toBe(false)
  })

  it('문제 수는 유형마다 0~4개, 합계 1~6개 안에서만 바꾸고 그 값으로 요청한다', async () => {
    const user = userEvent.setup()
    let body: unknown = null
    server.use(
      http.post(
        '/api/admin/training/question-candidates',
        async ({ request }) => {
          body = await request.json()
          return HttpResponse.json({
            topic: '지진',
            requestedCount: 6,
            generatedCount: 0,
            rejectedCount: 0,
            candidates: [],
            rejections: [],
          })
        },
      ),
    )
    renderNewLesson()
    await heading()

    // 합계 5에서 하나만 더 늘릴 수 있다.
    await user.click(screen.getByRole('button', { name: 'OX 하나 늘리기' }))
    expect(screen.getByText(/합계 6문제/)).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '객관식 하나 늘리기' }),
    ).toBeDisabled()

    await user.type(screen.getByLabelText('레슨 주제'), '  지진  ')
    await user.click(
      screen.getByRole('button', { name: /AI 문제 후보 만들기/ }),
    )

    expect(
      await screen.findByText(
        '새로 추가된 후보가 없어요. 문제 수나 주제를 바꿔 다시 만들어 보세요.',
      ),
    ).toBeInTheDocument()
    expect(body).toEqual({
      topic: '지진',
      oxCount: 3,
      multipleChoiceCount: 2,
      orderingCount: 1,
    })
  })

  it('후보를 만들면 문제, 정답, 해설, 근거와 관련도, 빠진 문제 이유를 보여 준다', async () => {
    const user = userEvent.setup()
    renderNewLesson()
    await generateDefault(user)

    expect(
      screen.getByRole('heading', { level: 2, name: '생성된 문제 후보 4개' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('자동 검증에서 1문제가 제외됐어요'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('객관식 1건: 근거 원문 문장을 찾지 못함'),
    ).toBeInTheDocument()

    const choice = card(Q.choice)
    expect(within(choice).getByText('근거 관련도 0.82')).toBeInTheDocument()
    expect(within(choice).getByText('earthquake.md')).toBeInTheDocument()
    expect(
      within(choice).getByText(/모든 층의 버튼을 눌러 가장 먼저 열리는 층에서/),
    ).toBeInTheDocument()
    const options = within(choice).getByRole('list', { name: '보기' })
    expect(within(options).getAllByRole('listitem')).toHaveLength(3)
    expect(
      within(options).getByText('모든 층 버튼을 눌러 먼저 열리는 층에서 내려요')
        .parentElement,
    ).toHaveTextContent('정답')

    const ordering = within(card(Q.ordering)).getByRole('list', {
      name: '올바른 순서',
    })
    expect(
      within(ordering)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      '1모든 층 버튼 누르기',
      '2먼저 열리는 층에서 내리기',
      '3계단으로 대피하기',
    ])
  })

  it('4문제를 수락해 저장하면 목록으로 돌아가 저장 안내와 새 레슨을 보여 준다', async () => {
    const user = userEvent.setup()
    let body: AdminLessonCreateRequest | null = null
    server.use(
      http.post('/api/admin/training/lessons', async ({ request }) => {
        body = (await request.clone().json()) as AdminLessonCreateRequest
        return undefined
      }),
    )
    const { router } = renderNewLesson()
    await generateDefault(user)

    await user.clear(screen.getByLabelText('레슨 제목'))
    await user.type(screen.getByLabelText('레슨 제목'), '엘리베이터에 있을 때')
    await acceptAll(user)

    const accepted = screen.getByRole('list', { name: '레슨 문제 순서' })
    expect(within(accepted).getAllByRole('listitem')).toHaveLength(4)
    expect(screen.getByText('4 / 4 완료')).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: '레슨 저장하기 (4 / 4)' }),
    )

    expect(
      await screen.findByText(/‘엘리베이터에 있을 때’ 레슨을 저장했어요/),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin')
    expect(
      screen.getByText(/흔들흔들! 지진에서 살아남기 4단계에 추가됐고/),
    ).toBeInTheDocument()
    const quake = screen.getByRole('region', {
      name: '흔들흔들! 지진에서 살아남기',
    })
    expect(
      await within(quake).findByText('엘리베이터에 있을 때'),
    ).toBeInTheDocument()
    expect(within(quake).getByText('등록 레슨 4개')).toBeInTheDocument()

    expect(body).toMatchObject({
      sectionId: 1,
      title: '엘리베이터에 있을 때',
      topic: '지진 - 엘리베이터에 있을 경우',
    })
    expect(body!.questions.map((q) => q.question)).toEqual([
      Q.ox1,
      Q.ox2,
      Q.choice,
      Q.ordering,
    ])
    // 저장 안내는 기록의 state 에서 지워 다시 뜨지 않는다.
    expect(router.state.location.state).toBeNull()
  })

  it('4개를 수락하면 다른 후보는 수락할 수 없고, 슬롯에서 빼면 다시 수락할 수 있다', async () => {
    const user = userEvent.setup()
    renderNewLesson()
    await generateDefault(user)
    // 후보를 하나 더 만들어 5개로 만든다.
    await user.click(screen.getByRole('button', { name: /AI 후보 더 만들기/ }))
    await screen.findByRole('heading', { name: /생성된 문제 후보 [5-9]개/ })
    await acceptAll(user)

    const extra = screen
      .getAllByRole('article')
      .find((a) => within(a).queryByRole('button', { name: '수락하기' }))!
    expect(
      within(extra).getByRole('button', { name: '수락하기' }),
    ).toBeDisabled()
    expect(within(extra).getByText('수락 자리가 다 찼어요')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '2번 문제 수락 취소' }))
    expect(
      within(extra).getByRole('button', { name: '수락하기' }),
    ).toBeEnabled()
    expect(
      within(card(Q.ox2)).getByRole('button', { name: '수락하기' }),
    ).toBeEnabled()
  })

  it('제목에 줄표가 있으면 저장하지 않고 제목 칸에 오류를 보여 준다', async () => {
    const user = userEvent.setup()
    renderNewLesson()
    await generateDefault(user)
    await user.clear(screen.getByLabelText('레슨 제목'))
    await user.type(screen.getByLabelText('레슨 제목'), '불—연기')
    await acceptAll(user)

    await user.click(
      screen.getByRole('button', { name: '레슨 저장하기 (4 / 4)' }),
    )

    expect(
      screen.getByText('제목에는 중간점이나 줄표를 쓸 수 없어요.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('레슨 제목')).toHaveFocus()
  })

  it('저장 응답이 올 때까지 제목과 후보, 슬롯을 고칠 수 없다', async () => {
    const user = userEvent.setup()
    let finish!: () => void
    const pending = new Promise<void>((resolve) => {
      finish = resolve
    })
    server.use(
      http.post('/api/admin/training/lessons', async () => {
        await pending
        return HttpResponse.error()
      }),
    )
    renderNewLesson()
    await generateDefault(user)
    await acceptAll(user)
    await user.click(
      screen.getByRole('button', { name: '레슨 저장하기 (4 / 4)' }),
    )
    const remove = screen.getByRole('button', { name: '1번 문제 수락 취소' })
    try {
      expect(remove).toBeDisabled()
      expect(screen.getByLabelText('레슨 제목')).toBeDisabled()
      expect(
        within(card(Q.ox1)).getByRole('button', { name: '고치기' }),
      ).toBeDisabled()
    } finally {
      finish()
    }
    await waitFor(() => expect(remove).toBeEnabled())
  })

  it('저장이 422 INVALID_QUESTION 이면 실패한 문제를 슬롯과 카드에 표시하고, 빼고 다시 저장하게 한다', async () => {
    const user = userEvent.setup()
    server.use(...scenarios['admin-save-rejected'])
    const { router } = renderNewLesson()
    await generateDefault(user)
    await acceptAll(user)

    await user.click(
      screen.getByRole('button', { name: '레슨 저장하기 (4 / 4)' }),
    )

    expect(
      await screen.findByText(
        '서버 검증을 통과하지 못한 문제가 1개 있어요. 표시한 문제를 고치거나 빼고 다시 저장해 주세요.',
      ),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin/sections/1/new-lesson')
    const slots = screen.getByRole('list', { name: '레슨 문제 순서' })
    expect(
      within(within(slots).getAllByRole('listitem')[1]).getByText(
        '근거 원문 문장을 찾지 못함',
      ),
    ).toBeInTheDocument()
    expect(
      within(card(Q.ox2)).getByText(/저장할 때 거절됐어요/),
    ).toBeInTheDocument()
    expect(
      within(card(Q.ox2)).getByText(/이 문제는 버리고 다른 후보를 수락해/),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '2번 문제 수락 취소' }))
    expect(
      within(card(Q.ox2)).queryByText(/저장할 때 거절됐어요/),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '레슨 저장하기 (3 / 4)' }),
    ).toBeDisabled()
  })

  it('저장할 때 인터넷이 끊기면 검수한 내용을 그대로 두고 다시 저장하라고 알린다', async () => {
    const user = userEvent.setup()
    server.use(
      http.post('/api/admin/training/lessons', () => HttpResponse.error()),
    )
    renderNewLesson()
    await generateDefault(user)
    await acceptAll(user)

    await user.click(
      screen.getByRole('button', { name: '레슨 저장하기 (4 / 4)' }),
    )

    expect(
      await screen.findByText(
        '인터넷 연결을 확인하고 다시 저장해 주세요. 검수한 내용은 그대로 있어요.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('4 / 4 완료')).toBeInTheDocument()
  })

  it.each([
    [
      'GROUNDING_NOT_FOUND',
      422,
      '이 주제로 찾은 행동요령 근거가 없어요. 추천 주제를 고르거나 주제를 바꿔 보세요.',
    ],
    [
      'QUESTION_GENERATION_FAILED',
      502,
      '문제를 만들지 못했어요. 잠시 후 다시 시도해 주세요.',
    ],
    [
      'QUESTION_GENERATION_UNAVAILABLE',
      503,
      '지금은 문제 생성을 쓸 수 없어요. 서버의 AI 설정을 확인해 주세요.',
    ],
  ])(
    '후보 만들기가 %s 면 이유와 다음 행동을 알린다',
    async (code, status, message) => {
      const user = userEvent.setup()
      server.use(
        http.post('/api/admin/training/question-candidates', () =>
          problem(status, code, '실패'),
        ),
      )
      renderNewLesson()
      await heading()
      await user.type(screen.getByLabelText('레슨 주제'), '지진')
      await user.click(
        screen.getByRole('button', { name: /AI 문제 후보 만들기/ }),
      )

      expect(await screen.findByRole('alert')).toHaveTextContent(message)
      expect(
        screen.getByRole('button', { name: /AI 문제 후보 만들기/ }),
      ).toBeEnabled()
    },
  )

  it('후보를 만드는 동안 기다리는 안내를 보여 주고, 그만 만들 수 있다', async () => {
    const user = userEvent.setup()
    server.use(
      http.post(
        '/api/admin/training/question-candidates',
        () => new Promise<never>(() => {}),
      ),
    )
    renderNewLesson()
    await heading()
    await user.type(screen.getByLabelText('레슨 주제'), '지진')
    await user.click(
      screen.getByRole('button', { name: /AI 문제 후보 만들기/ }),
    )

    expect(
      await screen.findByText('행동요령 원문을 찾아 문제를 만들고 있어요'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '후보를 만드는 중...' }),
    ).toBeDisabled()
    expect(screen.getByLabelText('레슨 주제')).toBeDisabled()

    await user.click(screen.getByRole('button', { name: '그만 만들기' }))
    expect(
      screen.queryByText('행동요령 원문을 찾아 문제를 만들고 있어요'),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /AI 문제 후보 만들기/ }),
    ).toBeEnabled()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('후보를 고치면 검사한 뒤 바꾸고, 고침 표시를 붙인다', async () => {
    const user = userEvent.setup()
    renderNewLesson()
    await generateDefault(user)

    await user.click(
      within(card(Q.choice)).getByRole('button', { name: '고치기' }),
    )
    const form = screen.getByRole('form', { name: '문제 고치기' })
    const question = within(form).getByLabelText('문제')
    expect(question).toHaveFocus()

    await user.clear(question)
    await user.type(question, '엘리베이터·지진?')
    await user.click(
      within(form).getByRole('button', { name: '고친 내용 적용' }),
    )
    expect(
      within(form).getByText('중간점이나 줄표는 쓸 수 없어요.'),
    ).toBeInTheDocument()

    await user.clear(question)
    await user.type(question, '엘리베이터에서 지진이 나면 무엇부터 해요?')
    await user.click(
      within(form).getByRole('radio', { name: '1번 보기를 정답으로' }),
    )
    await user.click(
      within(form).getByRole('button', { name: '고친 내용 적용' }),
    )

    const edited = card('엘리베이터에서 지진이 나면 무엇부터 해요?')
    expect(within(edited).getByText('고침')).toBeInTheDocument()
    expect(
      within(edited).getByText('엘리베이터 문을 힘껏 밀어 열어요')
        .parentElement,
    ).toHaveTextContent('정답')
  })

  it('순서 맞추기를 고칠 때 단계를 위아래로 옮길 수 있다', async () => {
    const user = userEvent.setup()
    renderNewLesson()
    await generateDefault(user)

    await user.click(
      within(card(Q.ordering)).getByRole('button', { name: '고치기' }),
    )
    const form = screen.getByRole('form', { name: '문제 고치기' })
    expect(
      within(form).getByRole('button', { name: '1번째 단계를 위로' }),
    ).toBeDisabled()
    await user.click(
      within(form).getByRole('button', { name: '1번째 단계를 아래로' }),
    )
    await user.click(
      within(form).getByRole('button', { name: '고친 내용 적용' }),
    )

    const steps = within(card(Q.ordering)).getByRole('list', {
      name: '올바른 순서',
    })
    expect(
      within(steps)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      '1먼저 열리는 층에서 내리기',
      '2모든 층 버튼 누르기',
      '3계단으로 대피하기',
    ])
  })

  it('버린 후보는 되돌릴 수 있다', async () => {
    const user = userEvent.setup()
    renderNewLesson()
    await generateDefault(user)

    await user.click(
      within(card(Q.ox2)).getByRole('button', { name: '버리기' }),
    )
    expect(
      screen.queryByRole('article', { name: Q.ox2 }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: '생성된 문제 후보 3개' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '되돌리기' }))
    expect(card(Q.ox2)).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: '생성된 문제 후보 4개' }),
    ).toBeInTheDocument()
  })

  it('아이 화면 미리보기에서 직접 풀어 보고, 그 자리에서 수락한다', async () => {
    const user = userEvent.setup()
    renderNewLesson()
    await generateDefault(user)

    await user.click(
      within(card(Q.ox1)).getByRole('button', { name: '아이 화면 미리보기' }),
    )
    const dialog = screen.getByRole('dialog', { name: '아이 화면 미리보기' })
    expect(within(dialog).getByText(Q.ox1)).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'O, 맞아요' }))
    expect(within(dialog).getByText('다시 생각해 봐요')).toBeInTheDocument()

    await user.click(
      within(dialog).getByRole('button', { name: '다시 풀어보기' }),
    )
    await user.click(
      within(dialog).getByRole('button', { name: 'X, 아니에요' }),
    )
    expect(within(dialog).getByText('정답이에요!')).toBeInTheDocument()

    await user.click(
      within(dialog).getByRole('button', { name: '이 문제 수락하기 (1 / 4)' }),
    )
    expect(
      within(dialog).getByRole('button', { name: '수락 취소 (1번 문제)' }),
    ).toBeInTheDocument()

    await user.click(
      within(dialog).getByRole('button', { name: '미리보기 닫기' }),
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(within(card(Q.ox1)).getByText('수락됨 (1번)')).toBeInTheDocument()
  })

  it('미리보기의 고치러 가기를 누르면 미리보기를 닫고 고치기를 연다', async () => {
    const user = userEvent.setup()
    renderNewLesson()
    await generateDefault(user)

    await user.click(
      within(card(Q.ordering)).getByRole('button', {
        name: '아이 화면 미리보기',
      }),
    )
    const dialog = screen.getByRole('dialog', { name: '아이 화면 미리보기' })
    // 순서 맞추기는 아이 화면처럼 정답 순서와 다르게 섞어 보여 준다.
    expect(
      within(dialog).getByText('먼저 할 일부터 차례로 눌러요'),
    ).toBeInTheDocument()
    await user.click(
      within(dialog).getByRole('button', { name: '고치러 가기' }),
    )

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(
      within(card(Q.ordering)).getByRole('form', { name: '문제 고치기' }),
    ).toBeInTheDocument()
  })

  it('후보가 있을 때 화면을 떠나려 하면 확인하고, 나가기를 눌러야 떠난다', async () => {
    const user = userEvent.setup()
    const { router } = renderNewLesson()
    await generateDefault(user)

    await user.click(screen.getByRole('link', { name: '목록으로' }))
    const confirm = await screen.findByRole('dialog', {
      name: '검수 중인 후보가 사라져요',
    })
    await user.click(
      within(confirm).getByRole('button', { name: '계속 검수하기' }),
    )
    expect(router.state.location.pathname).toBe('/admin/sections/1/new-lesson')
    expect(card(Q.ox1)).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: '목록으로' }))
    await user.click(
      within(
        await screen.findByRole('dialog', {
          name: '검수 중인 후보가 사라져요',
        }),
      ).getByRole('button', { name: '나가기' }),
    )
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin'))
  })

  it('후보가 없으면 확인 없이 목록으로 돌아간다', async () => {
    const user = userEvent.setup()
    const { router } = renderNewLesson()
    await heading()

    await user.click(screen.getByRole('link', { name: '목록으로' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it.each(['/admin/sections/abc/new-lesson', '/admin/sections/99/new-lesson'])(
    '없는 섹션(%s)이면 찾을 수 없다고 알린다',
    async (path) => {
      renderNewLesson(path)
      expect(
        await screen.findByRole('heading', {
          level: 1,
          name: '이 섹션을 찾을 수 없어요',
        }),
      ).toBeInTheDocument()
      expect(screen.getByRole('link', { name: '목록으로' })).toHaveAttribute(
        'href',
        '/admin',
      )
    },
  )

  it('추천 주제를 불러오지 못해도 주제를 직접 입력할 수 있고, 다시 불러올 수 있다', async () => {
    const user = userEvent.setup()
    server.use(
      http.get(
        '/api/admin/training/sections/:sectionId/topic-suggestions',
        () => problem(500, 'INTERNAL_ERROR', '실패'),
        { once: true },
      ),
    )
    renderNewLesson()
    await heading()

    expect(
      await screen.findByText(/추천 주제를 불러오지 못했어요/),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('레슨 주제')).toBeEnabled()

    await user.click(screen.getByRole('button', { name: '다시 불러오기' }))
    expect(
      await screen.findByRole('button', {
        name: '지진 - 엘리베이터에 있을 경우',
      }),
    ).toBeInTheDocument()
  })
})
