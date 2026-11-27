import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { routes } from '@/app/routes'
import { server } from '@/mocks/node'
import { childToken } from '@/mocks/token'
import { markAlertRedirected } from '@/entities/alert/redirected'
import { clearAccessToken, setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

// /child 아래는 아이만 들어올 수 있어서(RequireRole) 테스트마다 아이 토큰을 넣는다.
// 이 파일은 알림이 아니라 화면을 확인한다. 기본 목데이터의 응답 전 지진 알림(5번)이 홈으로 보내지 않도록 이미 보낸 기록을 남긴다.
beforeEach(() => {
  setAccessToken(childToken())
  markAlertRedirected(5)
})
afterEach(() => clearAccessToken())

const QA_URL = '/api/children/me/qa'

describe('또또에게 묻기', () => {
  it('아이 토큰으로 질문하면 답, 출처, 인용, 공식 링크를 보여 주고 입력창을 비운다', async () => {
    let sentAuth: string | null = null
    let sentBody: unknown = null
    server.use(
      http.post(QA_URL, async ({ request }) => {
        sentAuth = request.headers.get('Authorization')
        sentBody = await request.json()
        return HttpResponse.json({
          answer:
            '지진이나 불이 나면 엘리베이터는 타지 않아요. 계단으로 나가요.',
          grounded: true,
          sources: [
            {
              title: '지진 국민행동요령',
              fileName: 'earthquake.md',
              sourceUrl:
                'https://www.safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?category=earthQuake&menuSn=4',
              quotes: [
                '건물 밖으로 나갈 때에는 계단을 이용하여 신속하게 이동합니다. (엘리베이터 사용 금지)',
              ],
            },
            {
              title: '화재 국민행동요령',
              fileName: 'fire.md',
              sourceUrl:
                'https://www.safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?category=fires&menuSn=4',
              quotes: [
                '대피할 때는 엘리베이터를 절대 이용하지 않고 계단을 통하여 지상으로 안전하게 대피합니다.',
              ],
            },
          ],
        })
      }),
    )

    const user = userEvent.setup()
    renderWithProviders(routes, { initialEntries: ['/child/learn/ask'] })

    const input = screen.getByRole('textbox', { name: '또또에게 물어볼 말' })
    const send = screen.getByRole('button', { name: '물어보기' })
    expect(send).toBeDisabled()

    await user.type(input, '엘리베이터 타도 돼?')
    await user.click(send)

    expect(screen.getByText('엘리베이터 타도 돼?')).toBeInTheDocument()
    expect(
      await screen.findByText(
        '지진이나 불이 나면 엘리베이터는 타지 않아요. 계단으로 나가요.',
      ),
    ).toBeInTheDocument()
    expect(sentAuth).toMatch(/^Bearer /)
    expect(sentBody).toEqual({ question: '엘리베이터 타도 돼?' })
    expect(input).toHaveValue('')

    expect(
      screen.getByText('근거: 지진 국민행동요령, 화재 국민행동요령'),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('dialog', { name: '근거 자세히 보기' }),
    ).not.toBeInTheDocument()

    const openSources = screen.getByRole('button', { name: '근거 자세히 보기' })
    input.focus()
    fireEvent.click(openSources)

    const sheet = screen.getByRole('dialog', { name: '근거 자세히 보기' })
    expect(sheet).toHaveAttribute('aria-modal', 'true')
    expect(document.body.style.overflow).toBe('hidden')

    const earthquakeLink = within(sheet).getByRole('link', {
      name: '지진 국민행동요령',
    })
    expect(earthquakeLink).toHaveAttribute(
      'href',
      'https://www.safekorea.go.kr/safekorea-kor/acts/nacts/action-guide.do?category=earthQuake&menuSn=4',
    )
    expect(earthquakeLink).toHaveAttribute('target', '_blank')
    expect(earthquakeLink).toHaveAttribute('rel', 'noopener noreferrer')
    expect(
      within(sheet).getByText(
        '“건물 밖으로 나갈 때에는 계단을 이용하여 신속하게 이동합니다. (엘리베이터 사용 금지)”',
      ),
    ).toBeInTheDocument()

    await user.click(within(sheet).getByRole('button', { name: '닫기' }))
    expect(
      screen.queryByRole('dialog', { name: '근거 자세히 보기' }),
    ).not.toBeInTheDocument()
    expect(document.body.style.overflow).toBe('')
    expect(openSources).toHaveFocus()
  })

  it('근거 바텀시트는 X 버튼, 바깥 영역 클릭, Esc 키로 닫을 수 있다', async () => {
    const user = userEvent.setup()
    renderWithProviders(routes, { initialEntries: ['/child/learn/ask'] })

    await user.type(
      screen.getByRole('textbox', { name: '또또에게 물어볼 말' }),
      '엘리베이터 타도 돼?',
    )
    await user.click(screen.getByRole('button', { name: '물어보기' }))

    expect(
      await screen.findByText(
        '지진이나 불이 나면 엘리베이터는 타지 않아요. 계단으로 나가요.',
      ),
    ).toBeInTheDocument()

    const openSources = screen.getByRole('button', { name: '근거 자세히 보기' })

    // 상단 X 버튼으로 닫기
    await user.click(openSources)
    const sheetByX = screen.getByRole('dialog', { name: '근거 자세히 보기' })
    await user.click(
      within(sheetByX).getByRole('button', { name: '근거 창 닫기' }),
    )
    expect(
      screen.queryByRole('dialog', { name: '근거 자세히 보기' }),
    ).not.toBeInTheDocument()

    // 바깥 영역(dialog 자체) 클릭으로 닫기
    await user.click(openSources)
    const sheetByBackdrop = screen.getByRole('dialog', {
      name: '근거 자세히 보기',
    })
    fireEvent.click(sheetByBackdrop)
    expect(
      screen.queryByRole('dialog', { name: '근거 자세히 보기' }),
    ).not.toBeInTheDocument()

    // Esc 키로 닫기
    await user.click(openSources)
    const sheetByEsc = screen.getByRole('dialog', { name: '근거 자세히 보기' })
    fireEvent.keyDown(sheetByEsc, { key: 'Escape' })
    expect(
      screen.queryByRole('dialog', { name: '근거 자세히 보기' }),
    ).not.toBeInTheDocument()
  })

  it('이전 답변이 도착해도 대기 중 작성한 다음 질문을 유지한다', async () => {
    let releaseAnswer = () => {}
    const answerReady = new Promise<void>((resolve) => {
      releaseAnswer = resolve
    })
    server.use(
      http.post(QA_URL, async () => {
        await answerReady
        return HttpResponse.json({
          answer: '계단으로 가요.',
          grounded: false,
          sources: [],
        })
      }),
    )

    const user = userEvent.setup()
    renderWithProviders(routes, { initialEntries: ['/child/learn/ask'] })

    const input = screen.getByRole('textbox', { name: '또또에게 물어볼 말' })
    await user.type(input, '엘리베이터 타도 돼?')
    await user.click(screen.getByRole('button', { name: '물어보기' }))
    expect(
      screen.getByRole('button', { name: '또또가 생각 중이에요' }),
    ).toBeDisabled()

    await user.clear(input)
    await user.type(input, '밖으로 나가도 돼?')
    releaseAnswer()

    expect(await screen.findByText('계단으로 가요.')).toBeInTheDocument()
    expect(input).toHaveValue('밖으로 나가도 돼?')
    expect(screen.getByRole('button', { name: '물어보기' })).toBeEnabled()
  })

  it('기다리는 동안 생각 중 점을 보여 주고, 질문과 답 말풍선은 질문마다 새로 나타난다', async () => {
    let release = () => {}
    server.use(
      http.post(QA_URL, async ({ request }) => {
        const { question } = (await request.json()) as { question: string }
        await new Promise<void>((resolve) => {
          release = resolve
        })
        return HttpResponse.json({
          answer: `${question} 답이에요.`,
          grounded: false,
          sources: [],
        })
      }),
    )
    const user = userEvent.setup()
    renderWithProviders(routes, { initialEntries: ['/child/learn/ask'] })
    const input = screen.getByRole('textbox', { name: '또또에게 물어볼 말' })

    // 상단 인사 말풍선에는 등장 전환을 붙이지 않는다
    const greetingBody = screen
      .getByText('궁금한 걸 물어봐!')
      .closest('.bg-primary-soft')
    expect(greetingBody).not.toHaveClass(
      'origin-bottom-left',
      'starting:opacity-0',
    )

    await user.type(input, '계단 써?')
    await user.click(screen.getByRole('button', { name: '물어보기' }))
    const firstQuestion = screen.getByText('계단 써?')
    expect(firstQuestion).toHaveClass(
      'origin-bottom-right',
      'duration-200',
      'transition-[opacity,scale]',
      'ease-snappy',
      'starting:opacity-0',
      'motion-safe:starting:scale-96',
    )
    // 스크린 리더는 문장을 읽고, 점은 읽지 않는다
    const waiting = screen.getByText('행동요령을 찾아보고 있어요.')
    expect(waiting).toHaveClass('sr-only')
    const dots = waiting.nextElementSibling
    expect(dots).toHaveAttribute('aria-hidden', 'true')
    const dotItems = Array.from(dots?.children ?? []) as HTMLElement[]
    expect(dotItems).toHaveLength(3)
    dotItems.forEach((dot, index) => {
      expect(dot).toHaveClass(
        'animate-thinking-dot',
        'motion-reduce:animate-none',
      )
      expect(dot.style.animationDelay).toBe(`${index * 160}ms`)
    })
    const pendingBody = waiting.closest('.bg-primary-soft')
    expect(pendingBody).toHaveClass(
      'origin-bottom-left',
      'duration-240',
      'transition-[opacity,scale]',
      'ease-snappy',
      'starting:opacity-0',
      'motion-safe:starting:scale-96',
    )
    // 또또 그림은 움직이지 않고 상태가 바뀌어도 재마운트되지 않는다
    const responseToto = screen.getAllByRole('img', { name: '또또' }).at(-1)
    expect(responseToto).not.toHaveClass('origin-bottom-left')

    release()
    const firstAnswer = await screen.findByText('계단 써? 답이에요.')
    const answerBody = firstAnswer.closest('.bg-primary-soft')
    expect(answerBody).toHaveClass(
      'origin-bottom-left',
      'duration-240',
      'starting:opacity-0',
      'motion-safe:starting:scale-96',
    )
    expect(answerBody).not.toBe(pendingBody)
    expect(screen.getAllByRole('img', { name: '또또' }).at(-1)).toBe(
      responseToto,
    )
    expect(
      screen.queryByText('행동요령을 찾아보고 있어요.'),
    ).not.toBeInTheDocument()

    // 같은 문장을 다시 물어도 말풍선을 다시 마운트해야 다시 나타난다
    await user.type(input, '계단 써?')
    await user.click(screen.getByRole('button', { name: '물어보기' }))
    expect(screen.getByText('계단 써?')).not.toBe(firstQuestion)
    expect(screen.getByText('행동요령을 찾아보고 있어요.')).toBeInTheDocument()
    expect(screen.getAllByRole('img', { name: '또또' }).at(-1)).toBe(
      responseToto,
    )
    release()
    expect(
      (await screen.findByText('계단 써? 답이에요.')).closest(
        '.bg-primary-soft',
      ),
    ).not.toBe(answerBody)
  })

  it('오류 말풍선도 또또 그림을 유지한 채 몸통만 새로 나타난다', async () => {
    let release = () => {}
    server.use(
      http.post(QA_URL, async () => {
        await new Promise<void>((resolve) => {
          release = resolve
        })
        return HttpResponse.json({ code: 'QA_UNAVAILABLE' }, { status: 503 })
      }),
    )
    const user = userEvent.setup()
    renderWithProviders(routes, { initialEntries: ['/child/learn/ask'] })

    await user.type(
      screen.getByRole('textbox', { name: '또또에게 물어볼 말' }),
      '불 나면 어떡해?',
    )
    await user.click(screen.getByRole('button', { name: '물어보기' }))

    const pendingBody = screen
      .getByText('행동요령을 찾아보고 있어요.')
      .closest('.bg-primary-soft')
    const responseToto = screen.getAllByRole('img', { name: '또또' }).at(-1)

    release()
    const errorMessage = await screen.findByText(
      '지금은 또또가 쉬고 있어요. 조금 뒤에 다시 물어봐요.',
    )
    const errorBody = errorMessage.closest('.bg-primary-soft')
    expect(errorBody).toHaveClass(
      'origin-bottom-left',
      'duration-240',
      'transition-[opacity,scale]',
      'ease-snappy',
      'starting:opacity-0',
      'motion-safe:starting:scale-96',
    )
    expect(errorBody).not.toBe(pendingBody)
    expect(screen.getAllByRole('img', { name: '또또' }).at(-1)).toBe(
      responseToto,
    )
  })

  it('근거가 없으면 고정 안내와 근거 없음을 보여 준다', async () => {
    const user = userEvent.setup()
    renderWithProviders(routes, { initialEntries: ['/child/learn/ask'] })

    await user.type(
      screen.getByRole('textbox', { name: '또또에게 물어볼 말' }),
      '오늘 점심 뭐야?',
    )
    await user.click(screen.getByRole('button', { name: '물어보기' }))

    expect(
      await screen.findByText(
        '잘 모르겠어요. 확실하지 않은 내용은 가까운 어른에게 물어봐요.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('근거: 없음')).toBeInTheDocument()
    expect(screen.queryByText('근거 자세히 보기')).not.toBeInTheDocument()
  })

  it('출처 주소가 http 나 https 가 아니면 링크로 만들지 않는다', async () => {
    server.use(
      http.post(QA_URL, () =>
        HttpResponse.json({
          answer: '계단으로 나가요.',
          grounded: true,
          sources: [
            {
              title: '지진 국민행동요령',
              fileName: 'earthquake.md',
              sourceUrl: 'javascript:alert(1)',
              quotes: ['계단을 이용합니다.'],
            },
          ],
        }),
      ),
    )

    const user = userEvent.setup()
    renderWithProviders(routes, { initialEntries: ['/child/learn/ask'] })

    await user.type(
      screen.getByRole('textbox', { name: '또또에게 물어볼 말' }),
      '계단 써?',
    )
    await user.click(screen.getByRole('button', { name: '물어보기' }))

    expect(await screen.findByText('계단으로 나가요.')).toBeInTheDocument()
    await user.click(screen.getByText('근거 자세히 보기'))
    expect(
      screen.queryByRole('link', { name: '지진 국민행동요령' }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('“계단을 이용합니다.”')).toBeInTheDocument()
  })

  it('답을 못 받으면 다시 물어보라고 알려 주고 입력을 남긴다', async () => {
    server.use(
      http.post(QA_URL, () =>
        HttpResponse.json({ code: 'QA_ANSWER_FAILED' }, { status: 502 }),
      ),
    )
    const user = userEvent.setup()
    renderWithProviders(routes, { initialEntries: ['/child/learn/ask'] })

    const input = screen.getByRole('textbox', { name: '또또에게 물어볼 말' })
    await user.type(input, '불 나면 어떡해?')
    await user.click(screen.getByRole('button', { name: '물어보기' }))

    expect(
      await screen.findByText(
        '지금은 대답하기 어려워요. 조금 뒤에 다시 물어봐요.',
      ),
    ).toBeInTheDocument()
    expect(input).toHaveValue('불 나면 어떡해?')
  })

  it('서비스를 쓸 수 없으면 쉬고 있다고 알려 준다', async () => {
    server.use(
      http.post(QA_URL, () =>
        HttpResponse.json({ code: 'QA_UNAVAILABLE' }, { status: 503 }),
      ),
    )
    const user = userEvent.setup()
    renderWithProviders(routes, { initialEntries: ['/child/learn/ask'] })

    await user.type(
      screen.getByRole('textbox', { name: '또또에게 물어볼 말' }),
      '불 나면 어떡해?',
    )
    await user.click(screen.getByRole('button', { name: '물어보기' }))

    expect(
      await screen.findByText(
        '지금은 또또가 쉬고 있어요. 조금 뒤에 다시 물어봐요.',
      ),
    ).toBeInTheDocument()
  })

  it('인터넷이 끊기면 연결을 확인하라고 알려 준다', async () => {
    server.use(http.post(QA_URL, () => HttpResponse.error()))
    const user = userEvent.setup()
    renderWithProviders(routes, { initialEntries: ['/child/learn/ask'] })

    await user.type(
      screen.getByRole('textbox', { name: '또또에게 물어볼 말' }),
      '불 나면 어떡해?',
    )
    await user.click(screen.getByRole('button', { name: '물어보기' }))

    expect(
      await screen.findByText(
        '인터넷이 끊겼어요. 인터넷을 확인하고 다시 물어봐요.',
      ),
    ).toBeInTheDocument()
  })

  it('입력 검증 오류면 서버의 필드 메시지를 보여 준다', async () => {
    server.use(
      http.post(QA_URL, () =>
        HttpResponse.json(
          {
            code: 'INVALID_INPUT',
            errors: [
              { field: 'question', message: '질문은 200자 이하여야 해요.' },
            ],
          },
          { status: 400 },
        ),
      ),
    )
    const user = userEvent.setup()
    renderWithProviders(routes, { initialEntries: ['/child/learn/ask'] })

    await user.type(
      screen.getByRole('textbox', { name: '또또에게 물어볼 말' }),
      '긴 질문',
    )
    await user.click(screen.getByRole('button', { name: '물어보기' }))

    expect(
      await screen.findByText('질문은 200자 이하여야 해요.'),
    ).toBeInTheDocument()
  })
})
