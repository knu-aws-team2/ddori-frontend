import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RequireRole } from '@/app/guards'
import { RootLayout } from '@/app/RootLayout'
import { REPLIED_ALERT_HOLD_MS } from '@/entities/alert/latest'
import { LOCATION_GIVE_UP_MS } from '@/features/child-alerts/help-location'
import { replyViewMessage } from '@/features/child-alerts/reply-view'
import {
  REPLY_SLOW_MS,
  REPLY_TIMEOUT_MS,
} from '@/features/child-alerts/use-alert-reply'
import {
  MAX_PENDING_REFETCHES,
  PENDING_REFETCH_MS,
} from '@/features/child-alerts/use-child-alert-detail'
import { ALERT_LIST_REFETCH_MS } from '@/features/child-alerts/use-child-alerts'
import { useCurrentChildAlert } from '@/features/child-alerts/use-current-child-alert'
import {
  mockReplyOf,
  putMockAlert,
  readAlertFor,
  saveReplyFor,
  type MockAlert,
} from '@/mocks/alerts'
import { addChild, resetMockDb } from '@/mocks/db'
import { problem } from '@/mocks/auth'
import { alertNotFound } from '@/mocks/handlers'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { childToken } from '@/mocks/token'
import {
  ACCESS_TOKEN_STORAGE_KEY,
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

const LIST_PATH = '/api/children/me/alerts'
const DETAIL_PATH = '/api/children/me/alerts/:alertId'
const REPLY_PATH = '/api/children/me/alerts/:alertId/reply'

/** 김아이(대구광역시 북구). */
const CHILD = { id: 10, regionName: '대구광역시 북구' }
const HERE = { latitude: 35.8858, longitude: 128.5828, accuracy: 25 }

const MODE_TITLES = {
  loading: '불러오는 중',
  error: '못 불러옴',
  idle: '평상시',
  alert: '재난 알림',
} as const

// 훅을 쓰는 가장 작은 화면. 실제 화면(K-01~K-04)은 화면 이슈(#20, #21)에서 만든다.
function Harness() {
  const current = useCurrentChildAlert()
  const { view, press, retry, retryLocation } = current.reply
  const message = replyViewMessage(view)
  return (
    <main>
      <h1>{MODE_TITLES[current.mode]}</h1>
      <p>문제: {current.problem ?? '없음'}</p>
      {current.mode === 'error' ? (
        <button type="button" onClick={current.refetch}>
          다시 불러오기
        </button>
      ) : null}
      {current.alert ? (
        <section aria-label="알림">
          <h2>{current.alert.disasterType}</h2>
          <p>{current.alert.easyMessage}</p>
          {current.conversion.converting ? <p>바꾸는 중</p> : null}
          {current.conversion.gaveUp ? <p>바꾸기 멈춤</p> : null}
          {current.conversion.justConverted ? <p>쉬운 말로 바뀜</p> : null}
          <ol aria-label="행동 카드">
            {current.actionCards.map((card) => (
              <li key={card.text}>{card.text}</li>
            ))}
          </ol>
          <p>응답 상태: {view.kind}</p>
          <p role="status">{view.kind === 'error' ? '' : message}</p>
          {view.kind === 'error' ? <p role="alert">{message}</p> : null}
          <button type="button" onClick={() => press('SAFE')}>
            괜찮아요
          </button>
          <button type="button" onClick={() => press('HELP')}>
            도와줘요
          </button>
          <button type="button" onClick={current.dismiss}>
            다 봤어요
          </button>
          {view.kind === 'error' && view.canRetry ? (
            <button type="button" onClick={retry}>
              다시 보내기
            </button>
          ) : null}
          {view.kind === 'helpLocationFailed' ? (
            <button type="button" onClick={retryLocation}>
              위치 다시 보내기
            </button>
          ) : null}
        </section>
      ) : null}
    </main>
  )
}

function renderChild({ fakeTimers = false } = {}) {
  setAccessToken(childToken())
  const user = userEvent.setup(
    fakeTimers ? { advanceTimers: vi.advanceTimersByTime } : {},
  )
  const result = renderWithProviders(
    [
      {
        path: '/',
        element: <RootLayout />,
        children: [
          {
            path: 'child',
            element: <RequireRole role="CHILD" />,
            children: [{ index: true, element: <Harness /> }],
          },
          { path: 'login', element: <h1>로그인 화면</h1> },
        ],
      },
    ],
    { initialEntries: ['/child'] },
  )
  return { user, ...result }
}

const heading = (name: string) =>
  screen.findByRole('heading', { level: 1, name })
const button = (name: string) => screen.getByRole('button', { name })
const replyKind = (kind: string) => screen.findByText(`응답 상태: ${kind}`)
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

/** 요청 수를 센다. 응답은 다음 핸들러(default)가 한다. */
function countRequests(path: string) {
  const counter = { count: 0 }
  server.use(
    http.get(path, () => {
      counter.count += 1
    }),
  )
  return counter
}

/** 가장 최근 알림이 되게 넣는 변환이 끝난(DONE) 호우 알림. 행동 카드는 mocks/alerts.ts 기준 호우 묶음 9장. */
function rainAlert(overrides: Partial<MockAlert> = {}): MockAlert {
  return {
    id: 9,
    regionName: '대구광역시 북구',
    disasterType: '호우',
    emergencyStep: '긴급재난',
    issuedAt: Date.now(),
    originalMessage: '[대구광역시] 호우경보 발효.',
    conversionStatus: 'DONE',
    converted: {
      easyMessage: '비가 아주 많이 와요. 물가에 가지 말아요.',
      terms: [],
    },
    pendingReadsLeft: null,
    ...overrides,
  }
}

describe('useCurrentChildAlert: 지금 보여 줄 알림', () => {
  it('가장 최근 알림(응답 전)을 알림 화면으로 보여 주고 행동 카드를 순서대로 준다', async () => {
    renderChild()
    expect(await heading('재난 알림')).toBeInTheDocument()
    // 목록의 가장 최근 알림은 5번 지진 알림이다(mocks/alerts.ts).
    const alert = screen.getByRole('region', { name: '알림' })
    expect(within(alert).getByRole('heading', { name: '지진' })).toBeVisible()
    expect(await replyKind('none')).toBeInTheDocument()
    const cards = within(screen.getByRole('list', { name: '행동 카드' }))
    expect(cards.getAllByRole('listitem')).toHaveLength(4)
    expect(cards.getAllByRole('listitem')[0]).toHaveTextContent(
      '책상 밑으로 들어가 다리를 잡아요',
    )
  })

  it('알림이 없으면 평상시이고 상세를 부르지 않는다 (scenario=empty)', async () => {
    server.use(...scenarios.empty)
    const detail = countRequests(DETAIL_PATH)
    renderChild()
    expect(await heading('평상시')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: '알림' })).toBeNull()
    expect(detail.count).toBe(0)
  })

  it('가장 최근 알림에 응답한 지 오래됐으면 처음부터 평상시다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    // 목데이터를 처음부터 시간을 돌려 만든다. 알림과 응답이 모두 정해진 시간보다 앞선다.
    const now = Date.now()
    vi.setSystemTime(now - REPLIED_ALERT_HOLD_MS - 60_000)
    resetMockDb()
    putMockAlert(rainAlert())
    saveReplyFor(CHILD, 9, 'SAFE', null)
    vi.setSystemTime(now)

    renderChild({ fakeTimers: true })
    expect(await heading('평상시')).toBeInTheDocument()
    // 그보다 앞선, 응답하지 않은 알림(5번)은 보지 않는다.
    expect(screen.queryByRole('region', { name: '알림' })).toBeNull()
  })

  it('응답 뒤 화면은 정해진 시간이 지나면 화면을 연 채로 평상시로 바뀐다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    putMockAlert(rainAlert())
    const { user } = renderChild({ fakeTimers: true })
    await heading('재난 알림')
    await user.click(button('괜찮아요'))
    expect(await replyKind('safe')).toBeInTheDocument()

    await advance(REPLIED_ALERT_HOLD_MS - 60_000)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      '재난 알림',
    )
    await advance(60_000)
    expect(await heading('평상시')).toBeInTheDocument()
  })

  it('괜찮아요 뒤 dismiss 를 부르면 바로 평상시가 되고, 다시 열어도 유지되며 새 알림이 오면 다시 열린다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    putMockAlert(rainAlert({ id: 9, issuedAt: Date.now() - 1_000 }))
    const first = renderChild({ fakeTimers: true })
    await heading('재난 알림')
    await first.user.click(button('괜찮아요'))
    expect(await replyKind('safe')).toBeInTheDocument()

    await first.user.click(button('다 봤어요'))
    expect(await heading('평상시')).toBeInTheDocument()
    first.unmount()

    renderChild({ fakeTimers: true })
    expect(await heading('평상시')).toBeInTheDocument()

    putMockAlert(
      rainAlert({ id: 10, disasterType: '화재', issuedAt: Date.now() + 1_000 }),
    )
    await advance(ALERT_LIST_REFETCH_MS)
    expect(await heading('재난 알림')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('화재')
  })

  it('미응답이나 도와줘요 상태에서는 dismiss 를 불러도 알림 화면을 닫지 않는다', async () => {
    putMockAlert(rainAlert())
    const { user } = renderChild()
    await heading('재난 알림')

    await user.click(button('다 봤어요'))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      '재난 알림',
    )

    await user.click(button('도와줘요'))
    await vi.waitFor(() =>
      expect(mockReplyOf(CHILD.id, 9)?.status).toBe('HELP'),
    )
    await user.click(button('다 봤어요'))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      '재난 알림',
    )
  })

  it('타이머가 예정보다 조금 일찍 울려도 남은 시간 뒤에 다시 맞춰 평상시로 바뀐다', async () => {
    // 시계(Date)는 두고 타이머만 가짜로 돌려, 타이머가 시계보다 앞서 울리는 경우를 만든다.
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout'],
      shouldAdvanceTime: true,
    })
    putMockAlert(rainAlert())
    const { user } = renderChild({ fakeTimers: true })
    await heading('재난 알림')
    await user.click(button('괜찮아요'))
    expect(await replyKind('safe')).toBeInTheDocument()

    // 응답 뒤 화면은 기기 시계로 저장된 시각부터 센다. 이 시각은 그보다 조금 늦다.
    const savedAt = Date.now()
    const now = vi.spyOn(Date, 'now')
    try {
      // 타이머는 예정대로 울렸지만 시계는 5초 덜 갔다.
      now.mockReturnValue(savedAt + REPLIED_ALERT_HOLD_MS - 5_000)
      await advance(REPLIED_ALERT_HOLD_MS)
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
        '재난 알림',
      )
      now.mockReturnValue(savedAt + REPLIED_ALERT_HOLD_MS)
      await advance(5_000)
      expect(await heading('평상시')).toBeInTheDocument()
    } finally {
      // 정리 단계의 목데이터 초기화가 어긋난 시계를 쓰지 않게, 단언이 실패해도 바로 되돌린다.
      now.mockRestore()
    }
  })

  it('기기 시계가 서버보다 30분 넘게 앞서도 방금 한 응답의 화면은 바로 사라지지 않는다', async () => {
    putMockAlert(rainAlert())
    const realNow = Date.now.bind(Date)
    const now = vi
      .spyOn(Date, 'now')
      .mockImplementation(() => realNow() + REPLIED_ALERT_HOLD_MS + 60_000)
    try {
      const { user } = renderChild()
      await heading('재난 알림')
      await user.click(button('괜찮아요'))
      expect(await replyKind('safe')).toBeInTheDocument()
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
        '재난 알림',
      )
    } finally {
      // 정리 단계의 목데이터 초기화가 어긋난 시계를 쓰지 않게, 단언이 실패해도 바로 되돌린다.
      now.mockRestore()
    }
  })

  it('목록에 새 알림이 생기면 다음 조회에서 그 알림으로 바뀐다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    renderChild({ fakeTimers: true })
    await heading('재난 알림')
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('지진')

    putMockAlert(rainAlert())
    await advance(ALERT_LIST_REFETCH_MS)
    await vi.waitFor(() =>
      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
        '호우',
      ),
    )
    expect(await replyKind('none')).toBeInTheDocument()
  })

  it('상세를 못 불러와도 목록 값으로 알림 화면을 보여 준다', async () => {
    server.use(
      http.get(DETAIL_PATH, () =>
        problem(500, 'INTERNAL_ERROR', '잠시 후 다시 시도해 주세요.'),
      ),
    )
    renderChild()
    expect(await heading('재난 알림')).toBeInTheDocument()
    expect(await screen.findByText('문제: error')).toBeInTheDocument()
    expect(button('도와줘요')).toBeEnabled()
  })

  it('상세를 못 불러온 채로 응답해도 보낸 값이 저장됐다고 보여 준다', async () => {
    server.use(
      http.get(DETAIL_PATH, () =>
        problem(500, 'INTERNAL_ERROR', '잠시 후 다시 시도해 주세요.'),
      ),
    )
    const { user } = renderChild()
    expect(await heading('재난 알림')).toBeInTheDocument()
    expect(await screen.findByText('문제: error')).toBeInTheDocument()

    await user.click(button('괜찮아요'))
    expect(await replyKind('safe')).toBeInTheDocument()
    expect(mockReplyOf(CHILD.id, 5)?.status).toBe('SAFE')
  })

  it('상세가 ALERT_NOT_FOUND 면 평상시로 두고 목록을 다시 부른다', async () => {
    server.use(http.get(DETAIL_PATH, () => alertNotFound()))
    const list = countRequests(LIST_PATH)
    renderChild()
    expect(await heading('평상시')).toBeInTheDocument()
    await vi.waitFor(() => expect(list.count).toBeGreaterThanOrEqual(2))
  })

  it.each([
    [
      '서버 오류',
      () => problem(500, 'INTERNAL_ERROR', '잠시 후 다시 시도해 주세요.'),
      'error',
    ],
    ['네트워크 오류', () => HttpResponse.error(), 'offline'],
  ])(
    '목록을 %s 로 못 불러오면 오류 상태이고 다시 불러올 수 있다',
    async (_, fail, kind) => {
      server.use(http.get(LIST_PATH, fail))
      const { user } = renderChild()
      expect(await heading('못 불러옴')).toBeInTheDocument()
      expect(screen.getByText(`문제: ${kind}`)).toBeInTheDocument()

      server.resetHandlers()
      await user.click(button('다시 불러오기'))
      expect(await heading('재난 알림')).toBeInTheDocument()
      expect(screen.getByText('문제: 없음')).toBeInTheDocument()
    },
  )

  it('불러오는 동안은 loading 이다', async () => {
    server.use(
      http.get(LIST_PATH, async () => {
        await delay('infinite')
        return HttpResponse.json([])
      }),
    )
    renderChild()
    expect(await heading('불러오는 중')).toBeInTheDocument()
  })
})

describe('useCurrentChildAlert: 다시 불러오기', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })

  function setVisibility(state: DocumentVisibilityState) {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
    act(() => {
      window.dispatchEvent(new Event('visibilitychange'))
    })
  }

  it('목록은 보이는 동안 10초마다 부르고, 백그라운드에서는 멈추고, 돌아오면 바로 부른다', async () => {
    putMockAlert(rainAlert())
    const list = countRequests(LIST_PATH)
    renderChild({ fakeTimers: true })
    await heading('재난 알림')
    expect(list.count).toBe(1)

    await advance(ALERT_LIST_REFETCH_MS - 1_000)
    expect(list.count).toBe(1)
    await advance(1_000)
    await vi.waitFor(() => expect(list.count).toBe(2))

    setVisibility('hidden')
    await advance(ALERT_LIST_REFETCH_MS * 3)
    expect(list.count).toBe(2)

    setVisibility('visible')
    await vi.waitFor(() => expect(list.count).toBe(3))
  })

  it('목록이 401 이면 로그인 화면으로 가고 더 부르지 않는다', async () => {
    let unauthorized = 0
    renderChild({ fakeTimers: true })
    await heading('재난 알림')
    server.use(
      http.get(LIST_PATH, () => {
        unauthorized += 1
        return problem(401, 'UNAUTHORIZED', '로그인이 필요해요.')
      }),
    )
    await advance(ALERT_LIST_REFETCH_MS)
    expect(await heading('로그인 화면')).toBeInTheDocument()
    expect(getAccessToken()).toBeNull()
    expect(unauthorized).toBe(1)

    await advance(ALERT_LIST_REFETCH_MS * 3)
    expect(unauthorized).toBe(1)
  })

  it('변환 중(PENDING)인 상세는 3초마다 다시 부르고, DONE 이 되면 바뀌었다고 알린다', async () => {
    // 5번 지진 알림은 상세를 두 번 읽은 뒤 DONE 이 된다.
    const detail = countRequests(DETAIL_PATH)
    renderChild({ fakeTimers: true })
    await heading('재난 알림')
    expect(screen.getByText('바꾸는 중')).toBeInTheDocument()
    expect(detail.count).toBe(1)

    await advance(PENDING_REFETCH_MS)
    await vi.waitFor(() => expect(detail.count).toBe(2))
    await advance(PENDING_REFETCH_MS)
    expect(await screen.findByText('쉬운 말로 바뀜')).toBeInTheDocument()
    expect(screen.queryByText('바꾸는 중')).toBeNull()
    expect(
      screen.getByText(
        '대구 북구에서 땅이 흔들렸어요. 책상 밑에 들어가 머리를 지켜요.',
      ),
    ).toBeVisible()

    // DONE 뒤에는 3초 간격으로 부르지 않는다.
    const settled = detail.count
    await advance(PENDING_REFETCH_MS * 2)
    expect(detail.count).toBe(settled)
  })

  it('PENDING 이 계속되면 10번까지만 부르고, 백그라운드에서는 세지 않고 멈춘다', async () => {
    putMockAlert(rainAlert({ conversionStatus: 'PENDING' }))
    const detail = countRequests(DETAIL_PATH)
    renderChild({ fakeTimers: true })
    await heading('재난 알림')
    expect(detail.count).toBe(1)

    setVisibility('hidden')
    await advance(PENDING_REFETCH_MS * 5)
    expect(detail.count).toBe(1)
    // 돌아오면 한 번 바로 부른다(TanStack Query 의 창 포커스 조회). 이 조회는 PENDING 횟수에 넣지 않는다.
    setVisibility('visible')
    await vi.waitFor(() => expect(detail.count).toBe(2))

    for (let poll = 1; poll <= MAX_PENDING_REFETCHES; poll += 1) {
      await advance(PENDING_REFETCH_MS)
    }
    await vi.waitFor(() => expect(detail.count).toBe(2 + MAX_PENDING_REFETCHES))
    expect(await screen.findByText('바꾸기 멈춤')).toBeInTheDocument()
    await advance(PENDING_REFETCH_MS * 3)
    expect(detail.count).toBe(2 + MAX_PENDING_REFETCHES)
  })

  it('상세가 변환 중에 멈춰 있어도 목록이 DONE 으로 바뀌면 상세를 다시 불러와 쉬운 말을 보여 준다', async () => {
    putMockAlert(rainAlert({ conversionStatus: 'PENDING' }))
    const detail = countRequests(DETAIL_PATH)
    renderChild({ fakeTimers: true })
    await heading('재난 알림')
    for (let poll = 1; poll <= MAX_PENDING_REFETCHES; poll += 1) {
      await advance(PENDING_REFETCH_MS)
    }
    expect(await screen.findByText('바꾸기 멈춤')).toBeInTheDocument()
    const stopped = detail.count

    // 늦게 변환이 끝났다. 목록을 다시 불러올 때 알게 된다.
    putMockAlert(rainAlert({ conversionStatus: 'DONE' }))
    await advance(ALERT_LIST_REFETCH_MS)
    expect(
      await screen.findByText('비가 아주 많이 와요. 물가에 가지 말아요.'),
    ).toBeVisible()
    expect(screen.queryByText('바꾸는 중')).toBeNull()
    expect(detail.count).toBeGreaterThan(stopped)
  })
})

type GeoRequest = {
  success: PositionCallback
  error: PositionErrorCallback | null | undefined
  options: PositionOptions | undefined
}

/** 브라우저 위치 API 를 흉내 낸다. 응답은 테스트가 정해서 준다. */
function mockGeolocation() {
  const requests: GeoRequest[] = []
  const getCurrentPosition = vi.fn(
    (
      success: PositionCallback,
      error?: PositionErrorCallback | null,
      options?: PositionOptions,
    ) => {
      requests.push({ success, error, options })
    },
  )
  const watchPosition = vi.fn()
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition, watchPosition, clearWatch: vi.fn() },
  })
  const request = (index: number) => {
    const found = requests[index]
    if (!found) throw new Error(`위치 요청 ${index} 가 없다`)
    return found
  }
  return {
    getCurrentPosition,
    watchPosition,
    requests,
    found: (index: number, coords: Partial<GeolocationCoordinates>) =>
      act(() =>
        request(index).success({
          coords: coords as GeolocationCoordinates,
          timestamp: Date.now(),
        } as GeolocationPosition),
      ),
    failed: (index: number, code: number) =>
      act(() =>
        request(index).error?.({
          code,
          message: '',
          PERMISSION_DENIED: 1,
          POSITION_UNAVAILABLE: 2,
          TIMEOUT: 3,
        } as GeolocationPositionError),
      ),
  }
}

/** 보낸 응답 본문을 순서대로 모은다. 응답은 다음 핸들러(default)가 한다. */
function recordReplies() {
  const bodies: unknown[] = []
  server.use(
    http.put(REPLY_PATH, async ({ request }) => {
      bodies.push(await request.clone().json())
    }),
  )
  return bodies
}

/** 응답 요청을 붙잡아 두고 테스트가 하나씩 풀어 준다. 동시에 몇 개가 서버에 와 있었는지도 센다. */
function holdReplies() {
  const held: { body: unknown; release: () => void }[] = []
  const state = { active: 0, maxActive: 0 }
  server.use(
    http.put(REPLY_PATH, async ({ request }) => {
      const body: unknown = await request.clone().json()
      state.active += 1
      state.maxActive = Math.max(state.maxActive, state.active)
      await new Promise<void>((resolve) =>
        held.push({ body, release: resolve }),
      )
      state.active -= 1
    }),
  )
  const release = async (index: number) => {
    await vi.waitFor(() => expect(held[index]).toBeDefined())
    await act(async () => held[index]?.release())
  }
  return { held, state, release }
}

const statusText = () => screen.getByRole('status')

describe('useCurrentChildAlert: 응답 보내기', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    putMockAlert(rainAlert())
  })
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'geolocation')
  })

  async function openRainAlert() {
    const result = renderChild({ fakeTimers: true })
    await heading('재난 알림')
    await replyKind('none')
    return result
  }

  it('화면을 열기만 해서는 위치를 묻지 않는다', async () => {
    const geo = mockGeolocation()
    await openRainAlert()
    await advance(30_000)
    expect(geo.getCurrentPosition).not.toHaveBeenCalled()
  })

  it('"괜찮아요"는 위치 없이 보내고 서버가 저장한 뒤에만 safe 가 된다', async () => {
    const geo = mockGeolocation()
    const replies = holdReplies()
    const { user } = await openRainAlert()

    await user.click(button('괜찮아요'))
    await vi.waitFor(() => expect(replies.held).toHaveLength(1))
    expect(replies.held[0]?.body).toEqual({ status: 'SAFE' })
    expect(await replyKind('saving')).toBeInTheDocument()
    expect(statusText()).toHaveTextContent('보내는 중이에요.')

    await replies.release(0)
    expect(await replyKind('safe')).toBeInTheDocument()
    expect(statusText()).toHaveTextContent('괜찮아요 응답을 저장했어요.')
    expect(mockReplyOf(CHILD.id, 9)).toMatchObject({
      status: 'SAFE',
      location: null,
    })
    expect(geo.getCurrentPosition).not.toHaveBeenCalled()
  })

  it('"도와줘요"는 위치를 기다리지 않고 먼저 보내고, 위치를 찾으면 붙여 다시 보낸다', async () => {
    const geo = mockGeolocation()
    const bodies = recordReplies()
    const { user, queryClient } = await openRainAlert()

    await user.click(button('도와줘요'))
    expect(await replyKind('helpLocating')).toBeInTheDocument()
    expect(bodies).toEqual([{ status: 'HELP' }])
    // 지켜보지 않고 한 번만, 제한 시간을 두고 찾는다.
    expect(geo.getCurrentPosition).toHaveBeenCalledTimes(1)
    expect(geo.watchPosition).not.toHaveBeenCalled()
    expect(geo.requests[0]?.options?.timeout).toBeGreaterThan(0)

    await geo.found(0, HERE)
    expect(await replyKind('help')).toBeInTheDocument()
    expect(bodies[1]).toEqual({
      status: 'HELP',
      location: { latitude: 35.8858, longitude: 128.5828, accuracyMeters: 25 },
    })
    expect(mockReplyOf(CHILD.id, 9)?.location).toEqual({
      latitude: 35.8858,
      longitude: 128.5828,
      accuracyMeters: 25,
    })
    // 위치는 주소, 저장소, 캐시에 남지 않는다.
    expect(window.location.href).not.toContain('35.8858')
    expect(Object.keys(localStorage)).toEqual([ACCESS_TOKEN_STORAGE_KEY])
    expect(
      JSON.stringify(
        queryClient
          .getQueryCache()
          .getAll()
          .map((q) => q.state.data),
      ),
    ).not.toContain('35.8858')
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0)
  })

  it.each([
    ['거부하면', 'denied'],
    ['시간이 지나면', 'timeout'],
    ['브라우저가 답하지 않으면', 'silent'],
    ['위치 기능이 없으면', 'unsupported'],
    ['위도가 범위 밖이면', 'outOfRange'],
  ] as const)(
    '위치를 %s "도와줘요"는 남기고 위치만 못 보냈다고 알린다',
    async (_, kind) => {
      const geo = kind === 'unsupported' ? null : mockGeolocation()
      const bodies = recordReplies()
      const { user } = await openRainAlert()

      await user.click(button('도와줘요'))
      await vi.waitFor(() => expect(bodies).toHaveLength(1))
      if (geo && kind === 'denied') await geo.failed(0, 1)
      if (geo && kind === 'timeout') await geo.failed(0, 3)
      if (geo && kind === 'silent') await advance(LOCATION_GIVE_UP_MS)
      if (geo && kind === 'outOfRange') {
        await geo.found(0, { latitude: 135, longitude: 128.5, accuracy: 10 })
      }

      expect(await replyKind('helpLocationFailed')).toBeInTheDocument()
      expect(statusText()).toHaveTextContent(
        '도와줘요 응답은 저장했어요. 내 위치는 못 보냈어요.',
      )
      expect(screen.queryByRole('alert')).toBeNull()
      await advance(1_000)
      expect(bodies).toEqual([{ status: 'HELP' }])
    },
  )

  it('위치를 못 보냈으면 "위치 다시 보내기"로 다시 찾아 보낸다', async () => {
    const geo = mockGeolocation()
    const bodies = recordReplies()
    const { user } = await openRainAlert()

    await user.click(button('도와줘요'))
    await vi.waitFor(() => expect(geo.requests).toHaveLength(1))
    await geo.failed(0, 1)
    await replyKind('helpLocationFailed')

    await user.click(button('위치 다시 보내기'))
    expect(await replyKind('helpLocating')).toBeInTheDocument()
    expect(geo.requests).toHaveLength(2)
    await geo.found(1, HERE)
    expect(await replyKind('help')).toBeInTheDocument()
    expect(bodies).toEqual([
      { status: 'HELP' },
      {
        status: 'HELP',
        location: {
          latitude: 35.8858,
          longitude: 128.5828,
          accuracyMeters: 25,
        },
      },
    ])
  })

  it('위치를 붙인 재전송만 실패하면 위치만 못 보냈다고 알리고 다시 보낼 수 있다', async () => {
    const geo = mockGeolocation()
    server.use(
      http.put(REPLY_PATH, async ({ request }) => {
        const body = (await request.clone().json()) as { location?: unknown }
        if (body.location) {
          return problem(500, 'INTERNAL_ERROR', '잠시 후 다시 시도해 주세요.')
        }
        return undefined
      }),
    )
    const { user } = await openRainAlert()

    await user.click(button('도와줘요'))
    await vi.waitFor(() => expect(geo.requests).toHaveLength(1))
    await geo.found(0, HERE)
    expect(await replyKind('helpLocationFailed')).toBeInTheDocument()
    expect(button('위치 다시 보내기')).toBeVisible()
    expect(mockReplyOf(CHILD.id, 9)).toMatchObject({
      status: 'HELP',
      location: null,
    })
  })

  it('위치를 찾는 사이 "괜찮아요"로 바꾸면 늦게 온 위치는 보내지 않는다', async () => {
    const geo = mockGeolocation()
    const bodies = recordReplies()
    const { user } = await openRainAlert()

    await user.click(button('도와줘요'))
    await vi.waitFor(() => expect(bodies).toHaveLength(1))
    await user.click(button('괜찮아요'))
    expect(await replyKind('safe')).toBeInTheDocument()

    await geo.found(0, HERE)
    await advance(1_000)
    expect(bodies).toEqual([{ status: 'HELP' }, { status: 'SAFE' }])
    expect(screen.getByText('응답 상태: safe')).toBeInTheDocument()
    expect(mockReplyOf(CHILD.id, 9)).toMatchObject({
      status: 'SAFE',
      location: null,
    })
  })

  it('빠르게 "도와줘요", "괜찮아요", "도와줘요"를 누르면 하나씩 차례로 보내 마지막 값이 남는다', async () => {
    mockGeolocation()
    const replies = holdReplies()
    const { user } = await openRainAlert()

    await user.click(button('도와줘요'))
    await user.click(button('괜찮아요'))
    await user.click(button('도와줘요'))
    await vi.waitFor(() => expect(replies.held).toHaveLength(1))
    await advance(500)
    // 앞 요청이 끝나기 전에는 다음 요청을 보내지 않는다.
    expect(replies.held).toHaveLength(1)

    await replies.release(0)
    await replies.release(1)
    await replies.release(2)
    await vi.waitFor(() =>
      expect(mockReplyOf(CHILD.id, 9)?.status).toBe('HELP'),
    )
    expect(replies.held.map((item) => item.body)).toEqual([
      { status: 'HELP' },
      { status: 'SAFE' },
      { status: 'HELP' },
    ])
    expect(replies.state.maxActive).toBe(1)
  })

  it('같은 값을 보내는 중이거나 이미 저장된 값을 다시 누르면 보내지 않는다', async () => {
    const replies = holdReplies()
    const { user } = await openRainAlert()

    await user.click(button('괜찮아요'))
    await user.click(button('괜찮아요'))
    await replies.release(0)
    await replyKind('safe')
    await user.click(button('괜찮아요'))
    await advance(1_000)
    expect(replies.held).toHaveLength(1)
  })

  it.each([
    [
      '서버 오류',
      () => problem(500, 'INTERNAL_ERROR', '잠시 후 다시 시도해 주세요.'),
    ],
    [
      '입력 오류',
      () => problem(400, 'INVALID_INPUT', '입력값을 확인해 주세요.'),
    ],
  ])(
    '%s 로 실패하면 error 가 되고 "다시 보내기"로 다시 보낸다',
    async (_, fail) => {
      server.use(http.put(REPLY_PATH, fail, { once: true }))
      const { user } = await openRainAlert()

      await user.click(button('괜찮아요'))
      expect(await screen.findByRole('alert')).toHaveTextContent(
        '아직 못 보냈어요. 다시 보내 볼까요?',
      )
      expect(screen.getByText('응답 상태: error')).toBeInTheDocument()
      expect(mockReplyOf(CHILD.id, 9)).toBeUndefined()

      await user.click(button('다시 보내기'))
      expect(await replyKind('safe')).toBeInTheDocument()
      expect(screen.queryByRole('alert')).toBeNull()
    },
  )

  it('같은 화면에서 다른 아이의 토큰으로 바뀌면 앞 아이의 저장된 응답을 보여 주지 않고 새 아이의 응답을 보낸다', async () => {
    const authorizations: (string | null)[] = []
    server.use(
      http.put(REPLY_PATH, ({ request }) => {
        authorizations.push(request.headers.get('authorization'))
        return undefined
      }),
    )
    const { user } = await openRainAlert()
    await user.click(button('괜찮아요'))
    expect(await replyKind('safe')).toBeInTheDocument()
    expect(authorizations).toHaveLength(1)

    // 다른 탭에서 같은 지역의 다른 아이로 로그인했다(화면은 그대로 열려 있다).
    const other = addChild({
      guardianId: 1,
      name: '박아이',
      regionName: CHILD.regionName,
    })
    const otherToken = childToken(other.id)
    act(() => setAccessToken(otherToken))

    expect(await replyKind('none')).toBeInTheDocument()
    await user.click(button('괜찮아요'))
    expect(await replyKind('safe')).toBeInTheDocument()
    expect(authorizations).toHaveLength(2)
    expect(authorizations[1]).toBe(`Bearer ${otherToken}`)
  })

  it('실패한 뒤 같은 값을 거의 동시에 두 번 눌러도 한 번만 보낸다', async () => {
    server.use(
      http.put(
        REPLY_PATH,
        () => problem(500, 'INTERNAL_ERROR', '잠시 후 다시 시도해 주세요.'),
        { once: true },
      ),
    )
    const { user } = await openRainAlert()
    await user.click(button('괜찮아요'))
    expect(await screen.findByRole('alert')).toBeInTheDocument()

    const replies = holdReplies()
    // 다시 그려지기 전에 두 번 눌린 것처럼 같은 조작 안에서 연달아 누른다.
    act(() => {
      button('괜찮아요').click()
      button('괜찮아요').click()
    })
    await replies.release(0)
    await advance(1_000)
    expect(replies.held).toHaveLength(1)
    await replyKind('safe')
  })

  it('오프라인이어도 바로 보내 보고, 못 보냈으면 어른에게 말하라고 하며 저절로 다시 보내지 않는다', async () => {
    let count = 0
    server.use(
      http.put(REPLY_PATH, () => {
        count += 1
        return HttpResponse.error()
      }),
    )
    mockGeolocation()
    const { user } = await openRainAlert()

    await user.click(button('도와줘요'))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '아직 못 보냈어요. 인터넷이 안 돼요. 옆에 있는 어른에게 바로 말해요.',
    )
    expect(count).toBe(1)
    await advance(60_000)
    expect(count).toBe(1)
  })

  it('응답이 늦으면 아직 보내는 중이라고 알리고, 너무 늦으면 끊고 다시 보내게 한다', async () => {
    server.use(
      http.put(
        REPLY_PATH,
        async () => {
          await delay('infinite')
          return HttpResponse.json({})
        },
        { once: true },
      ),
    )
    const { user } = await openRainAlert()

    await user.click(button('괜찮아요'))
    expect(await replyKind('saving')).toBeInTheDocument()
    await advance(REPLY_SLOW_MS)
    expect(statusText()).toHaveTextContent(
      '아직 보내는 중이에요. 급하면 옆에 있는 어른에게 바로 말해요.',
    )

    await advance(REPLY_TIMEOUT_MS - REPLY_SLOW_MS)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '답이 오지 않아요. 옆에 있는 어른에게도 말해요.',
    )
    await user.click(button('다시 보내기'))
    expect(await replyKind('safe')).toBeInTheDocument()
  })

  it('응답할 수 없는 알림(ALERT_NOT_FOUND)이면 다시 보내기 없이 안내하고 목록을 다시 부른다', async () => {
    server.use(http.put(REPLY_PATH, () => alertNotFound()))
    const list = countRequests(LIST_PATH)
    const { user } = await openRainAlert()
    const before = list.count

    await user.click(button('괜찮아요'))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '이 알림에는 이제 대답할 수 없어요. 옆에 있는 어른에게 바로 말해요.',
    )
    expect(screen.queryByRole('button', { name: '다시 보내기' })).toBeNull()
    await vi.waitFor(() => expect(list.count).toBe(before + 1))
  })

  it('응답이 401 이면 로그인 화면으로 간다', async () => {
    server.use(
      http.put(REPLY_PATH, () =>
        problem(401, 'UNAUTHORIZED', '로그인이 필요해요.'),
      ),
    )
    const { user } = await openRainAlert()
    await user.click(button('괜찮아요'))
    expect(await heading('로그인 화면')).toBeInTheDocument()
    expect(getAccessToken()).toBeNull()
  })

  it('보내기 전에 로그아웃되면 차례를 기다리던 응답은 보내지 않는다', async () => {
    mockGeolocation()
    const replies = holdReplies()
    const { user } = await openRainAlert()

    await user.click(button('괜찮아요'))
    await user.click(button('도와줘요'))
    await vi.waitFor(() => expect(replies.held).toHaveLength(1))
    act(() => clearAccessToken())
    await replies.release(0)
    await advance(1_000)
    expect(replies.held.map((item) => item.body)).toEqual([{ status: 'SAFE' }])
  })

  it('위치를 찾는 사이 다른 알림으로 바뀌면 찾은 위치는 어느 알림에도 보내지 않는다', async () => {
    const geo = mockGeolocation()
    const sent: { alertId: string; body: unknown }[] = []
    server.use(
      http.put(REPLY_PATH, async ({ request, params }) => {
        sent.push({
          alertId: String(params.alertId),
          body: await request.clone().json(),
        })
      }),
    )
    const { user } = await openRainAlert()

    await user.click(button('도와줘요'))
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    putMockAlert(rainAlert({ id: 12, disasterType: '태풍' }))
    await advance(ALERT_LIST_REFETCH_MS)
    await vi.waitFor(() =>
      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
        '태풍',
      ),
    )
    expect(await replyKind('none')).toBeInTheDocument()

    await geo.found(0, HERE)
    await advance(1_000)
    expect(sent).toEqual([{ alertId: '9', body: { status: 'HELP' } }])
    expect(mockReplyOf(CHILD.id, 9)?.location).toBeNull()
    expect(mockReplyOf(CHILD.id, 12)).toBeUndefined()
    expect(screen.getByText('응답 상태: none')).toBeInTheDocument()
  })

  it('상세를 다시 부르는 중에 보내도 옛 조회 결과가 보낸 응답을 덮어쓰지 않는다', async () => {
    // 늘 PENDING 이라 3초마다 상세를 다시 부른다.
    putMockAlert(rainAlert({ conversionStatus: 'PENDING' }))
    const hold = { on: false, waiting: [] as (() => void)[] }
    server.use(
      http.get(DETAIL_PATH, async () => {
        if (!hold.on) return undefined
        // 요청이 온 때의 서버 값(응답 전)을 늦게 돌려준다.
        const stale = readAlertFor(CHILD, 9)
        await new Promise<void>((resolve) => hold.waiting.push(resolve))
        return HttpResponse.json(stale)
      }),
    )
    const { user } = await openRainAlert()

    hold.on = true
    await advance(PENDING_REFETCH_MS)
    await vi.waitFor(() => expect(hold.waiting).toHaveLength(1))
    await user.click(button('괜찮아요'))
    expect(await replyKind('safe')).toBeInTheDocument()
    await act(async () => hold.waiting[0]?.())
    await advance(100)
    expect(screen.getByText('응답 상태: safe')).toBeInTheDocument()
  })
})
