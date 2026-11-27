import { onlineManager, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/routes'
import { REPLIED_ALERT_HOLD_MS } from '@/entities/alert/latest'
import { markAlertRedirected } from '@/entities/alert/redirected'
import { saveReplyFor } from '@/mocks/alerts'
import { alertNotFound } from '@/mocks/handlers'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { childToken } from '@/mocks/token'
import { resetTrainingMock } from '@/mocks/training'
import { clearAccessToken, setAccessToken } from '@/shared/api/access-token'
import { createQueryClient } from '@/shared/lib/query-client'
import { renderWithProviders } from '@/shared/test/render-with-providers'

const CHILD = { id: 10, regionName: '대구광역시 북구' }
const ALERTS = '/api/children/me/alerts'
const ALERT_DETAIL = '/api/children/me/alerts/:alertId'

afterEach(() => {
  onlineManager.setOnline(true)
  resetTrainingMock()
})
// /child 아래는 아이만 들어올 수 있어서(RequireRole) 테스트마다 아이 토큰을 넣는다.
// 기본 목데이터에는 미응답 지진 알림(5번)이 들어 있어, 평상시 학습 테스트는 알림을 비우고 시작한다.
beforeEach(() => {
  setAccessToken(childToken())
  server.use(http.get(ALERTS, () => HttpResponse.json([])))
})
afterEach(() => clearAccessToken())

const SECTIONS = '/api/children/me/training/sections'

/** 지진 3개를 다 하고 4번째가 새로 생긴 상태, 비와 물은 할 레슨을 다 한 상태 */
function sectionsWithNewLesson() {
  const lesson = (
    id: number,
    step: number,
    status: string,
    isNew?: boolean,
  ) => ({ id, step, title: `레슨 ${id}`, status, isNew })
  return [
    {
      id: 1,
      code: 'EARTHQUAKE',
      title: '흔들흔들! 지진에서 살아남기',
      disasterGroup: '지진',
      displayOrder: 1,
      completedLessonCount: 3,
      totalLessonCount: 4,
      lessons: [
        lesson(1, 1, 'COMPLETED'),
        lesson(2, 2, 'COMPLETED'),
        lesson(3, 3, 'COMPLETED'),
        lesson(9, 4, 'AVAILABLE', true),
      ],
    },
    {
      id: 2,
      code: 'WATER',
      title: '비와 물에서 안전 지키기',
      disasterGroup: '비와 물',
      displayOrder: 2,
      completedLessonCount: 1,
      totalLessonCount: 1,
      lessons: [lesson(4, 1, 'COMPLETED')],
    },
  ]
}

/** 섹션과 배지 API를 같은 상태(지진 배지 받음, 비와 물 도장 1개)로 맞춘다 */
function mockNewLessonState() {
  const badge = (code: string, sectionCode: string, current: number) => ({
    id: current,
    code,
    name: code,
    sectionId: 1,
    sectionCode,
    requiredLessonCount: 3,
    currentLessonCount: current,
    earned: current >= 3,
    earnedAt: current >= 3 ? '2026-11-25T09:00:00Z' : null,
  })
  server.use(
    http.get(SECTIONS, () => HttpResponse.json(sectionsWithNewLesson())),
    http.get('/api/children/me/badges', () =>
      HttpResponse.json([
        badge('EARTHQUAKE_MASTER', 'EARTHQUAKE', 3),
        badge('WATER_MASTER', 'WATER', 1),
      ]),
    ),
  )
}

describe('학습 탭 (배지 모으기판)', () => {
  it('재난마다 배지 카드와 다음 레슨 버튼을 보여 주고, 헤더에 내 이름과 레벨을 표시한다', async () => {
    renderWithProviders(routes, { initialEntries: ['/child/learn'] })

    expect(await screen.findByText('김아이')).toBeInTheDocument()
    expect(screen.getByText('LV.1 새싹 대원')).toBeInTheDocument()

    const board = await screen.findByRole('list', { name: '재난별 훈련' })
    expect(within(board).getAllByRole('listitem')).toHaveLength(4)
    expect(
      screen.getByRole('link', {
        name: '지진, 튼튼 거북이 배지까지 레슨 2개 남았어요',
      }),
    ).toHaveAttribute('href', '/child/learn/sections/EARTHQUAKE')
    expect(
      screen.getByRole('link', { name: '지진 밖으로 나갈 때, 이어 하기' }),
    ).toHaveAttribute('href', '/child/learn/lessons/2')
    expect(
      screen.getByRole('link', { name: '비와 물 비가 많이 올 때, 시작하기' }),
    ).toHaveAttribute('href', '/child/learn/lessons/4')
  })

  it('배지 카드는 쌓임 맥락을 격리해 내부 버튼의 z-index 가 카드 밖으로 새지 않는다', async () => {
    renderWithProviders(routes, { initialEntries: ['/child/learn'] })

    const board = await screen.findByRole('list', { name: '재난별 훈련' })
    for (const card of within(board).getAllByRole('listitem')) {
      expect(card).toHaveClass('isolate')
    }
  })

  it('새 레슨이 생기면 새 레슨 도착, 할 레슨이 없으면 준비 중이라고 알려 준다', async () => {
    mockNewLessonState()
    renderWithProviders(routes, { initialEntries: ['/child/learn'] })

    expect(
      await screen.findByRole('link', {
        name: '지진 레슨 9, 새 레슨 도착!',
      }),
    ).toHaveAttribute('href', '/child/learn/lessons/9')
    expect(
      screen.getByRole('link', { name: '지진, 튼튼 거북이 배지를 받았어요' }),
    ).toBeInTheDocument()
    expect(screen.getByText('새 레슨 준비 중')).toBeInTheDocument()
  })

  it('목록이 비면 빈 상태를, 오류면 다시 불러오기를 보여 준다', async () => {
    server.use(http.get(SECTIONS, () => HttpResponse.json([])))
    const { unmount } = renderWithProviders(routes, {
      initialEntries: ['/child/learn'],
    })
    expect(await screen.findByText('아직 훈련이 없어요')).toBeInTheDocument()
    unmount()

    server.use(
      http.get(SECTIONS, () =>
        HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 }),
      ),
    )
    renderWithProviders(routes, { initialEntries: ['/child/learn'] })
    expect(
      await screen.findByRole('button', { name: '다시 불러오기' }),
    ).toBeInTheDocument()
  })

  it('배지 API가 실패해도 판은 보인다', async () => {
    server.use(
      http.get('/api/children/me/badges', () =>
        HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 }),
      ),
    )
    renderWithProviders(routes, { initialEntries: ['/child/learn'] })
    expect(
      await screen.findByRole('link', {
        name: '지진, 튼튼 거북이 배지까지 레슨 2개 남았어요',
      }),
    ).toBeInTheDocument()
  })

  it('또또에게 묻기로 갈 수 있다', async () => {
    renderWithProviders(routes, { initialEntries: ['/child/learn'] })
    expect(screen.getByRole('link', { name: '또또에게 묻기' })).toHaveAttribute(
      'href',
      '/child/learn/ask',
    )
  })

  it('모르는 섹션 코드가 와도 오류 없이 기본 배지 아이콘과 섹션 제목으로 보여 준다', async () => {
    const unknownSection = {
      id: 99,
      code: 'SNOW',
      title: '눈이 많이 올 때',
      disasterGroup: '폭설',
      displayOrder: 5,
      completedLessonCount: 0,
      totalLessonCount: 1,
      lessons: [
        { id: 99, step: 1, title: '눈길 조심하기', status: 'AVAILABLE' },
      ],
    }
    server.use(http.get(SECTIONS, () => HttpResponse.json([unknownSection])))

    const { unmount } = renderWithProviders(routes, {
      initialEntries: ['/child/learn'],
    })
    expect(
      await screen.findByRole('link', {
        name: '폭설, 눈이 많이 올 때 배지까지 레슨 3개 남았어요',
      }),
    ).toHaveAttribute('href', '/child/learn/sections/SNOW')
    expect(
      screen.getByRole('link', { name: '폭설 눈길 조심하기, 시작하기' }),
    ).toHaveAttribute('href', '/child/learn/lessons/99')
    unmount()

    renderWithProviders(routes, {
      initialEntries: ['/child/learn/sections/SNOW'],
    })
    expect(
      await screen.findByRole('heading', { name: '눈이 많이 올 때' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: '레슨 3개를 더 하면 눈이 많이 올 때 배지!',
      }),
    ).toBeInTheDocument()
  })
})

describe('재난 상세', () => {
  it('배지까지 남은 레슨과 레슨 상태를 보여 준다', async () => {
    renderWithProviders(routes, {
      initialEntries: ['/child/learn/sections/EARTHQUAKE'],
    })

    expect(
      await screen.findByRole('heading', {
        name: '흔들흔들! 지진에서 살아남기',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: '레슨 2개를 더 하면 튼튼 거북이 배지!',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: '도장 3칸 중 1칸' }),
    ).toBeInTheDocument()

    const list = screen.getByRole('list', { name: '레슨 목록' })
    expect(
      within(list).getByRole('link', {
        name: '집에서 흔들릴 때, 다 했어요. 다시 하기',
      }),
    ).toHaveAttribute('href', '/child/learn/lessons/1')
    expect(
      within(list).getByRole('link', { name: '밖으로 나갈 때, 지금 하기' }),
    ).toHaveAttribute('href', '/child/learn/lessons/2')
    expect(within(list).getByText('앞 레슨을 하면 열려요')).toBeInTheDocument()
    expect(
      screen.getByText('새 레슨이 계속 생겨요. 생기면 여기에 나와요.'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: '학습으로 돌아가기' }),
    ).toHaveAttribute('href', '/child/learn')
  })

  it('배지를 받은 뒤 새로 생긴 레슨을 표시한다', async () => {
    mockNewLessonState()
    renderWithProviders(routes, {
      initialEntries: ['/child/learn/sections/EARTHQUAKE'],
    })

    expect(
      await screen.findByRole('heading', {
        name: '튼튼 거북이 배지를 받았어요!',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: '새 레슨 레슨 9, 지금 하기' }),
    ).toBeInTheDocument()
    expect(screen.getByText('3개 했어요')).toBeInTheDocument()
  })

  it('없는 재난이면 찾지 못했다고 알려 준다', async () => {
    renderWithProviders(routes, {
      initialEntries: ['/child/learn/sections/SNOW'],
    })
    expect(
      await screen.findByText('이 훈련을 찾지 못했어요'),
    ).toBeInTheDocument()
  })
})

describe('레슨 풀이', () => {
  it('틀린 문제를 다시 맞히면 결과와 포인트를 보여 준다', async () => {
    const user = userEvent.setup()
    renderWithProviders(routes, { initialEntries: ['/child/learn/lessons/4'] })

    // 1번 OX(정답 O)를 틀린다
    await user.click(await screen.findByRole('button', { name: 'X, 아니에요' }))
    expect(screen.getByText('다시 생각해 봐요')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '다음' }))

    // 2번 OX(정답 X), 3번, 4번 객관식은 맞힌다
    await user.click(screen.getByRole('button', { name: 'X, 아니에요' }))
    expect(screen.getByText('정답이에요!')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '다음' }))
    await user.click(screen.getByRole('button', { name: '높은 곳으로 가요' }))
    await user.click(screen.getByRole('button', { name: '다음' }))
    await user.click(
      screen.getByRole('button', { name: '창문을 닫고 떨어져 있어요' }),
    )
    await user.click(screen.getByRole('button', { name: '다음' }))

    // 틀린 1번이 다시 나온다
    expect(
      screen.getByText('아까 틀린 문제예요. 다시 해 봐요!'),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'O, 맞아요' }))
    await user.click(screen.getByRole('button', { name: '다음' }))

    expect(
      await screen.findByRole('heading', { name: '레슨 완료!' }),
    ).toBeInTheDocument()
    expect(screen.getByText('+10P')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '레슨 목록으로' })).toHaveAttribute(
      'href',
      '/child/learn/sections/WATER',
    )
  })

  it('순서 맞추기는 차례로 눌러 정하고, 다시 누르면 뺀다', async () => {
    const user = userEvent.setup()
    renderWithProviders(routes, { initialEntries: ['/child/learn/lessons/2'] })

    await user.click(await screen.findByRole('button', { name: 'X, 아니에요' }))
    await user.click(screen.getByRole('button', { name: '다음' }))
    await user.click(
      screen.getByRole('button', { name: '가방이나 손으로 감싸요' }),
    )
    await user.click(screen.getByRole('button', { name: '다음' }))
    await user.click(
      screen.getByRole('button', { name: '운동장 같은 넓은 곳' }),
    )
    await user.click(screen.getByRole('button', { name: '다음' }))

    const check = screen.getByRole('button', { name: '확인하기' })
    expect(check).toBeDisabled()

    await user.click(screen.getByRole('button', { name: '넓은 곳으로 가요' }))
    await user.click(
      screen.getByRole('button', {
        name: '1번째 넓은 곳으로 가요, 눌러서 빼기',
      }),
    )
    await user.click(
      screen.getByRole('button', { name: '책상 밑으로 들어가요' }),
    )
    await user.click(
      screen.getByRole('button', { name: '계단으로 밖으로 나가요' }),
    )
    await user.click(screen.getByRole('button', { name: '넓은 곳으로 가요' }))
    await user.click(check)

    expect(screen.getByText('정답이에요!')).toBeInTheDocument()
  })

  it('다음 레슨으로 이어서 풀고, 섹션 레슨 3개를 마치면 배지를 받는다', async () => {
    const user = userEvent.setup()
    renderWithProviders(routes, { initialEntries: ['/child/learn/lessons/2'] })

    const answer = async (name: string) => {
      await user.click(await screen.findByRole('button', { name }))
      if (name !== '넓은 곳으로 가요') {
        await user.click(screen.getByRole('button', { name: '다음' }))
      }
    }
    await answer('X, 아니에요')
    await answer('가방이나 손으로 감싸요')
    await answer('운동장 같은 넓은 곳')
    await user.click(
      screen.getByRole('button', { name: '책상 밑으로 들어가요' }),
    )
    await user.click(
      screen.getByRole('button', { name: '계단으로 밖으로 나가요' }),
    )
    await answer('넓은 곳으로 가요')
    await user.click(screen.getByRole('button', { name: '확인하기' }))
    await user.click(screen.getByRole('button', { name: '다음' }))

    await user.click(
      await screen.findByRole('link', { name: '다음 레슨 하기' }),
    )
    await answer('O, 맞아요')
    await answer('119')
    await answer('X, 아니에요')
    await answer('라디오나 안내 방송')

    // 새 배지는 축하 창으로 먼저 보여 주고, 닫기 전에는 버튼이 없다.
    const dialog = await screen.findByRole('dialog', {
      name: '튼튼 거북이 배지를 받았어요!',
    })
    expect(screen.getByText('+15P')).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: '레슨 목록으로' }),
    ).not.toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: '좋아요' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('튼튼 거북이 배지를 받았어요!')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '레슨 목록으로' })).toHaveFocus()

    // 레슨 목록으로 돌아가면 방금 찍힌 마지막 도장(3번째 칸)이 쾅 찍힌다.
    await user.click(screen.getByRole('link', { name: '레슨 목록으로' }))
    const stamps = await screen.findByRole('img', { name: '도장 3칸 중 3칸' })
    await vi.waitFor(() =>
      expect(stamps.querySelector('[data-stamped]')).toBe(stamps.children[2]),
    )
  })

  it('잠긴 레슨은 열지 못했다고 알려 준다', async () => {
    renderWithProviders(routes, { initialEntries: ['/child/learn/lessons/3'] })
    expect(await screen.findByText('문제를 열지 못했어요')).toBeInTheDocument()
  })

  it('잠긴 레슨(403)은 ApiError를 던져 재시도하지 않고 바로 오류를 보여 준다', async () => {
    let calls = 0
    server.use(
      http.get('/api/children/me/training/lessons/3', () => {
        calls += 1
        return HttpResponse.json(
          { status: 403, title: 'LESSON_LOCKED', code: 'LESSON_LOCKED' },
          { status: 403 },
        )
      }),
    )
    const queryClient = createQueryClient()
    const router = createMemoryRouter(routes, {
      initialEntries: ['/child/learn/lessons/3'],
    })
    const { unmount } = render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )
    try {
      expect(
        await screen.findByText('문제를 열지 못했어요'),
      ).toBeInTheDocument()
      expect(calls).toBe(1)
    } finally {
      unmount()
      queryClient.clear()
    }
  })
})

describe('오프라인 처리', () => {
  it.each([
    ['/child/learn', '다시 불러오기', '레슨마다 도장을 찍어 줄게!'],
    [
      '/child/learn/sections/EARTHQUAKE',
      '다시 불러오기',
      '흔들흔들! 지진에서 살아남기',
    ],
    [
      '/child/learn/lessons/2',
      '다시 열기',
      '지진이 나면 엘리베이터를 타고 나가요.',
    ],
  ])(
    '%s 는 기기가 오프라인이면 로딩에서 멈추지 않고 인터넷 안내를 보여 주고, 다시 연결되면 불러온다',
    async (path, buttonName, loadedText) => {
      onlineManager.setOnline(false)
      renderWithProviders(routes, { initialEntries: [path] })

      expect(await screen.findByText('인터넷이 끊겼어요')).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: buttonName }),
      ).toBeInTheDocument()

      act(() => {
        onlineManager.setOnline(true)
      })
      expect(await screen.findByText(loadedText)).toBeInTheDocument()
    },
  )

  it('네트워크 오류가 나면 오프라인 안내를 보여 준다', async () => {
    server.use(http.get(SECTIONS, () => HttpResponse.error()))
    renderWithProviders(routes, { initialEntries: ['/child/learn'] })

    expect(await screen.findByText('인터넷이 끊겼어요')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '다시 불러오기' }),
    ).toBeInTheDocument()
  })
})

describe('재난 중 학습 잠금: 홈으로 보냄', () => {
  // 새 알림 이동(ChildLayout)은 알림마다 한 번만 보낸다. 5번은 이미 보낸 알림으로 두고,
  // 학습 화면이 잠금이면 스스로 홈으로 보내는지만 확인한다.
  beforeEach(() => markAlertRedirected(5))

  const pathOf = (router: { state: { location: { pathname: string } } }) =>
    router.state.location.pathname

  it.each([
    '/child/learn',
    '/child/learn/sections/EARTHQUAKE',
    '/child/learn/lessons/2',
  ])(
    '%s 는 응답하지 않은 재난 알림이 있으면 홈으로 바꿔 보낸다',
    async (path) => {
      // 기본 MSW 알림 핸들러(미응답 5번 지진 알림)를 그대로 쓴다.
      server.resetHandlers()
      const { router } = renderWithProviders(routes, {
        initialEntries: [path],
      })

      await waitFor(() => expect(pathOf(router)).toBe('/child'))
      expect(router.state.historyAction).toBe('REPLACE')
      expect(
        screen.queryByRole('list', { name: '재난별 훈련' }),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('list', { name: '레슨 목록' }),
      ).not.toBeInTheDocument()
    },
  )

  it.each([
    ['/child/learn', '재난별 훈련'],
    ['/child/learn/lessons/2', '번째 레슨'],
  ])(
    '%s 는 알림을 불러오는 동안 훈련을 먼저 보여 주지 않고, 잠금이면 홈으로 간다',
    async (path, trainingText) => {
      server.resetHandlers()
      let release = () => {}
      const gate = new Promise<void>((resolve) => {
        release = resolve
      })
      server.use(
        http.get(ALERTS, async () => {
          await gate
          return undefined
        }),
      )
      const { router } = renderWithProviders(routes, {
        initialEntries: [path],
      })

      expect(
        await screen.findByText('훈련을 열 수 있는지 보고 있어요'),
      ).toBeInTheDocument()
      // 학습 섹션과 레슨 응답이 먼저 와도 훈련은 그리지 않는다.
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
      expect(
        screen.queryByText(new RegExp(trainingText)),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByRole('list', { name: trainingText }),
      ).not.toBeInTheDocument()
      expect(pathOf(router)).toBe(path)

      release()
      await waitFor(() => expect(pathOf(router)).toBe('/child'))
    },
  )

  it('도와줘요(HELP)로 응답한 뒤 30분 안에는 홈으로 보내고, 30분이 지나면 연다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    server.resetHandlers()
    saveReplyFor(CHILD, 5, 'HELP', null)

    const { router } = renderWithProviders(routes, {
      initialEntries: ['/child/learn'],
    })
    await waitFor(() => expect(pathOf(router)).toBe('/child'))

    // 30분이 지난 뒤 다시 학습 탭으로 간다. 홈에서도 잠금을 보고 있으므로 같은 목록을 쓴다.
    await act(() => vi.advanceTimersByTimeAsync(REPLIED_ALERT_HOLD_MS))
    await act(() => router.navigate('/child/learn'))
    expect(
      await screen.findByRole('list', { name: '재난별 훈련' }),
    ).toBeInTheDocument()
    expect(pathOf(router)).toBe('/child/learn')
  })

  it('도장 state 와 함께 재난 상세에 들어와도 잠겨 있으면 홈으로 가서 머문다', async () => {
    server.resetHandlers()
    const router = createMemoryRouter(routes, {
      initialEntries: [
        {
          pathname: '/child/learn/sections/EARTHQUAKE',
          state: { stampedLessonId: 1, badgeEarned: false },
        },
      ],
    })
    const queryClient = createQueryClient()
    const view = render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )
    try {
      await waitFor(() => expect(pathOf(router)).toBe('/child'))
      await act(() => new Promise((resolve) => setTimeout(resolve, 100)))
      expect(pathOf(router)).toBe('/child')
    } finally {
      view.unmount()
      queryClient.clear()
    }
  })

  it('괜찮아요(SAFE)로 응답하면 잠기지 않아 훈련을 할 수 있다', async () => {
    server.resetHandlers()
    saveReplyFor(CHILD, 5, 'SAFE', null)

    const { router } = renderWithProviders(routes, {
      initialEntries: ['/child/learn'],
    })
    expect(
      await screen.findByRole('list', { name: '재난별 훈련' }),
    ).toBeInTheDocument()
    expect(pathOf(router)).toBe('/child/learn')
  })

  it('알림 상세가 ALERT_NOT_FOUND 면 잠그지 않는다', async () => {
    server.resetHandlers()
    server.use(http.get(ALERT_DETAIL, () => alertNotFound()))

    const { router } = renderWithProviders(routes, {
      initialEntries: ['/child/learn'],
    })
    expect(
      await screen.findByRole('list', { name: '재난별 훈련' }),
    ).toBeInTheDocument()
    expect(pathOf(router)).toBe('/child/learn')
  })

  it('이미 보낸 알림이면 또또에게 묻기에 머문다', async () => {
    server.resetHandlers()
    const { router } = renderWithProviders(routes, {
      initialEntries: ['/child/learn/ask'],
    })

    expect(
      await screen.findByRole('heading', { name: '또또에게 묻기' }),
    ).toBeInTheDocument()
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)))
    expect(pathOf(router)).toBe('/child/learn/ask')
  })

  it.each([
    '/child/learn?locked=1',
    '/child/learn/sections/EARTHQUAKE?locked=1',
    '/child/learn/lessons/2?locked=1',
  ])('%s 는 알림이 없어도 개발용 파라미터로 홈으로 보낸다', async (path) => {
    const { router } = renderWithProviders(routes, { initialEntries: [path] })
    await waitFor(() => expect(pathOf(router)).toBe('/child'))
  })

  it('미응답 재난 알림이 있어도 개발용 ?locked=0 으로 잠금을 풀 수 있다', async () => {
    server.resetHandlers()
    renderWithProviders(routes, { initialEntries: ['/child/learn?locked=0'] })

    expect(
      await screen.findByRole('list', { name: '재난별 훈련' }),
    ).toBeInTheDocument()
  })

  // 실제 앱과 같이 다시 시도하는 QueryClient 로 띄운다(테스트 기본은 재시도 없음).
  function renderWithRetries(path: string) {
    const queryClient = createQueryClient()
    const router = createMemoryRouter(routes, { initialEntries: [path] })
    const view = render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )
    return {
      router,
      cleanup: () => {
        view.unmount()
        queryClient.clear()
      },
    }
  }

  it('알림 목록이 500 이면 다시 시도하는 동안은 잠금 확인을 보여 주고, 다 실패한 뒤에는 머물지 않고 훈련을 보여 준다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    server.resetHandlers()
    server.use(
      http.get(ALERTS, () =>
        HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 }),
      ),
    )
    const { cleanup } = renderWithRetries('/child/learn')
    try {
      // 첫 조회가 실패하고 다시 시도를 기다리는 동안. 재시도가 알림을 받아 오면 홈으로 가야 하므로 훈련을 먼저 그리지 않는다.
      await act(() => vi.advanceTimersByTimeAsync(500))
      expect(
        screen.getByText('훈련을 열 수 있는지 보고 있어요'),
      ).toBeInTheDocument()
      expect(
        screen.queryByRole('list', { name: '재난별 훈련' }),
      ).not.toBeInTheDocument()
      // 재시도를 다 쓰고 10초 재조회가 지난 뒤에는 확인 화면에 머물지 않는다.
      await act(() => vi.advanceTimersByTimeAsync(15_000))
      expect(
        screen.getByRole('list', { name: '재난별 훈련' }),
      ).toBeInTheDocument()
      expect(
        screen.queryByText('훈련을 열 수 있는지 보고 있어요'),
      ).not.toBeInTheDocument()
    } finally {
      cleanup()
    }
  })

  it.each([
    ['error', scenarios.error, '다시 불러오기'],
    ['offline', scenarios.offline, '다시 불러오기'],
  ])(
    '%s 시나리오에서는 15초 뒤에도 잠금 확인이 아니라 화면의 오류 안내를 보여 준다',
    async (_name, handlers, buttonName) => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
      server.use(...handlers)
      const { cleanup } = renderWithRetries('/child/learn')
      try {
        await act(() => vi.advanceTimersByTimeAsync(15_000))
        expect(
          await screen.findByRole('button', { name: buttonName }),
        ).toBeInTheDocument()
        expect(
          screen.queryByText('훈련을 열 수 있는지 보고 있어요'),
        ).not.toBeInTheDocument()
      } finally {
        cleanup()
      }
    },
  )
})
