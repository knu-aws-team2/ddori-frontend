import { QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { StrictMode } from 'react'
import {
  createMemoryRouter,
  Link,
  RouterProvider,
  type RouteObject,
} from 'react-router'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { RequireRole } from '@/app/guards'
import { RootLayout } from '@/app/RootLayout'
import { REPLIED_ALERT_HOLD_MS } from '@/entities/alert/latest'
import { endSession } from '@/entities/session'
import {
  announcementText,
  childStateLabel,
  helpLocationText,
  recordText,
} from '@/features/guardian-alerts/status-text'
import { useGuardianStatus } from '@/features/guardian-alerts/use-guardian-status'
import { problem } from '@/mocks/auth'
import { mockHelpLocation } from '@/mocks/guardian-alerts'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { sseResponse, type SseSink } from '@/mocks/sse'
import { guardianToken } from '@/mocks/token'
import { getAccessToken, setAccessToken } from '@/shared/api/access-token'
import type { components } from '@/shared/api/schema'
import { createQueryClient } from '@/shared/lib/query-client'
import { renderWithProviders } from '@/shared/test/render-with-providers'

type GuardianAlertResponse = components['schemas']['GuardianAlertResponse']
type ChildReply = components['schemas']['ChildReply']

const EVENTS_PATH = '/api/guardians/me/events'
const ALERTS_PATH = '/api/guardians/me/alerts'
// backend 는 없는 값을 null 로 준다. 명세 타입에는 null 이 없어 바꿔 넣는다.
const NULL = null as unknown as undefined

const MODE_TITLES = {
  loading: '불러오는 중',
  error: '못 불러옴',
  idle: '대기',
  waiting: '응답대기',
  safe: '안전',
  emergency: '긴급',
} as const

// 훅을 쓰는 가장 작은 화면. 실제 화면(P-01~P-04)은 화면 이슈(#26)에서 만든다.
function Harness() {
  const status = useGuardianStatus()
  return (
    <main>
      <h1>{MODE_TITLES[status.mode]}</h1>
      {status.card ? (
        <section aria-label="상태 카드">
          <h2>{status.card.title}</h2>
          <p>{status.card.body}</p>
        </section>
      ) : null}
      <p>문제: {status.problem ?? '없음'}</p>
      <p>연결: {status.connection}</p>
      {status.connectionNotice ? <p>{status.connectionNotice}</p> : null}
      <ul aria-label="아이별 상태">
        {status.children.map((child) => (
          <li key={child.childId} aria-label={child.childName}>
            {childStateLabel(child.state)}
          </li>
        ))}
      </ul>
      <ul aria-label="도와줘요 위치">
        {status.helpLocations.map((help) => {
          const text = helpLocationText(help)
          return (
            <li key={help.childId}>
              <p>{text.summary}</p>
              {text.coordinates ? <p>{text.coordinates}</p> : null}
            </li>
          )
        })}
      </ul>
      <ol aria-label="최근 기록">
        {status.records.map((record) => (
          <li key={`${record.kind}-${record.at}`}>{recordText(record).text}</li>
        ))}
      </ol>
      <p>알림 번호: {status.announcement?.id ?? '없음'}</p>
      <p role="status">
        {status.announcement ? announcementText(status.announcement) : ''}
      </p>
      <button type="button" onClick={status.dismiss}>
        확인했어요
      </button>
      <button type="button" onClick={status.retry}>
        다시 불러오기
      </button>
      <button type="button" onClick={() => endSession()}>
        로그아웃
      </button>
      <Link to="/guardian/history">기록</Link>
    </main>
  )
}

const routes: RouteObject[] = [
  {
    path: '/',
    element: <RootLayout />,
    children: [
      { path: 'login', element: <h1>보호자 로그인</h1> },
      {
        path: 'guardian',
        element: <RequireRole role="GUARDIAN" />,
        children: [
          { index: true, element: <Harness /> },
          { path: 'history', element: <h1>기록 화면</h1> },
        ],
      },
    ],
  },
]

function renderGuardian() {
  setAccessToken(guardianToken())
  const user = userEvent.setup()
  const result = renderWithProviders(routes, { initialEntries: ['/guardian'] })
  return { user, ...result }
}

const findMode = (mode: keyof typeof MODE_TITLES) =>
  screen.findByRole('heading', { level: 1, name: MODE_TITLES[mode] })

const cardTitle = () => screen.getByRole('heading', { level: 2 })

const childItem = (name: string) =>
  within(screen.getByRole('list', { name: '아이별 상태' })).getByRole(
    'listitem',
    { name },
  )

/** 테스트가 이벤트를 직접 보내는 스트림. 연결마다 sink 하나가 생긴다. */
function controlledStream() {
  const sinks: SseSink[] = []
  server.use(
    http.get(EVENTS_PATH, ({ request }) =>
      sseResponse(request, (sink) => {
        sinks.push(sink)
      }),
    ),
  )
  const sinkAt = async (index: number) => {
    await waitFor(() => expect(sinks.length).toBeGreaterThan(index))
    return sinks[index]!
  }
  return { sinks, sinkAt }
}

/** 경로별 요청 횟수를 센다. */
function countRequests(path: string) {
  const counter = { value: 0 }
  const listener = ({ request }: { request: Request }) => {
    if (new URL(request.url).pathname === path) counter.value += 1
  }
  server.events.on('request:start', listener)
  onTestFinished(() => server.events.removeListener('request:start', listener))
  return counter
}

function alertsResponse(children: ChildReply[]) {
  const alerts: GuardianAlertResponse[] = [
    {
      id: 5,
      disasterType: '지진',
      emergencyStep: '긴급재난',
      issuedAt: new Date().toISOString(),
      originalMessage: '[행정안전부] 지진',
      children,
    },
  ]
  server.use(http.get(ALERTS_PATH, () => HttpResponse.json(alerts)))
}

const reply = (status: 'SAFE' | 'HELP') => ({
  alertId: 5,
  status,
  location: NULL,
  respondedAt: new Date().toISOString(),
})

const child = (
  childId: number,
  childName: string,
  overrides: Partial<ChildReply> = {},
): ChildReply => ({
  childId,
  childName,
  reply: NULL,
  remindCount: 0,
  noResponseSince: NULL,
  ...overrides,
})

/** fetch 로 연 스트림 요청의 signal. openapi-fetch 요청(Request 객체)은 빼고 본다. */
function streamSignals(fetchSpy: {
  mock: { calls: unknown[][] }
}): AbortSignal[] {
  return fetchSpy.mock.calls
    .filter(([input]) => String(input).endsWith(EVENTS_PATH))
    .map(([, init]) => (init as RequestInit).signal!)
}

const later = (ms: number) => new Date(Date.now() + ms).toISOString()

describe('보호자 실시간 상태', () => {
  it('스트림이 connected 를 준 뒤에 초기 조회를 부른다', async () => {
    const stream = controlledStream()
    const alertRequests = countRequests(ALERTS_PATH)
    renderGuardian()

    const sink = await stream.sinkAt(0)
    expect(await findMode('loading')).toBeVisible()
    expect(alertRequests.value).toBe(0)

    sink.send('connected', {})
    expect(await findMode('emergency')).toBeVisible()
    expect(alertRequests.value).toBe(1)
    expect(screen.getByText('연결: open')).toBeVisible()
  })

  it('가장 최근 알림으로 긴급을 고르고, 도와줘요 위치와 최근 기록을 준다 (scenario=default)', async () => {
    renderGuardian()
    await findMode('emergency')
    expect(cardTitle()).toHaveTextContent('김아이 도와줘요!')
    expect(childItem('김아이')).toHaveTextContent('도와줘요')
    const help = within(screen.getByRole('list', { name: '도와줘요 위치' }))
    expect(help.getByText('위치를 받았어요(오차 약 25m)')).toBeVisible()
    expect(help.getByText('북위 35.8858, 동경 128.5828')).toBeVisible()
    const records = within(screen.getByRole('list', { name: '최근 기록' }))
    expect(
      records.getAllByRole('listitem').map((li) => li.textContent),
    ).toEqual([
      '김아이에게서 도와줘요 응답이 왔어요.',
      '지진 재난문자를 아이가 받았어요',
    ])
  })

  it('알림이 없으면 대기다 (scenario=empty)', async () => {
    server.use(...scenarios.empty)
    renderGuardian()
    await findMode('idle')
    expect(cardTitle()).toHaveTextContent('아이에게 온 재난문자가 없어요')
    expect(
      within(screen.getByRole('list', { name: '최근 기록' })).queryAllByRole(
        'listitem',
      ),
    ).toEqual([])
  })

  it('응답 전이나 응답 없음인 아이가 있으면 응답대기, 모두 괜찮아요면 안전이다', async () => {
    alertsResponse([
      child(10, '김아이', { reply: reply('SAFE') }),
      child(12, '이아이', {
        remindCount: 1,
        noResponseSince: new Date().toISOString(),
      }),
    ])
    const first = renderGuardian()
    await findMode('waiting')
    expect(screen.getByText('응답을 기다리는 아이가 1명 있어요.')).toBeVisible()
    expect(childItem('이아이')).toHaveTextContent('응답 없음, 재알림 1번')
    first.unmount()

    alertsResponse([
      child(10, '김아이', { reply: reply('SAFE') }),
      child(11, '김둘째', { reply: reply('SAFE') }),
    ])
    renderGuardian()
    await findMode('safe')
    expect(cardTitle()).toHaveTextContent('김아이, 김둘째 안전해요!')
  })

  it('여러 아이 중 하나라도 도와줘요면 긴급이 먼저다. 위치가 없으면 못 받았다고 알린다', async () => {
    alertsResponse([
      child(10, '김아이', { reply: reply('SAFE') }),
      child(11, '김둘째'),
      child(12, '이아이', { reply: reply('HELP') }),
    ])
    renderGuardian()
    await findMode('emergency')
    expect(cardTitle()).toHaveTextContent('이아이 도와줘요!')
    expect(screen.getByText(/위치를 못 받았어요/)).toBeVisible()
    expect(screen.queryByText(/북위/)).not.toBeInTheDocument()
  })

  it('응답 이벤트로 안전, 긴급을 오가고, 위치만 바뀌면 다시 알리지 않는다', async () => {
    const stream = controlledStream()
    renderGuardian()
    const sink = await stream.sinkAt(0)
    sink.send('connected', {})
    await findMode('emergency')

    sink.send('reply-changed', {
      alertId: 5,
      childId: 10,
      status: 'SAFE',
      location: null,
      respondedAt: later(1_000),
      statusChanged: true,
    })
    await findMode('safe')
    expect(screen.getByRole('status')).toHaveTextContent(
      '김아이에게서 괜찮아요 응답이 왔어요.',
    )

    sink.send('reply-changed', {
      alertId: 5,
      childId: 10,
      status: 'HELP',
      location: mockHelpLocation,
      respondedAt: later(2_000),
      statusChanged: true,
    })
    await findMode('emergency')
    expect(screen.getByRole('status')).toHaveTextContent(
      '김아이에게서 도와줘요 응답이 왔어요.',
    )
    const announced = screen.getByText(/^알림 번호:/).textContent

    sink.send('reply-changed', {
      alertId: 5,
      childId: 10,
      status: 'HELP',
      location: { latitude: 35.9, longitude: 128.6, accuracyMeters: 8 },
      respondedAt: later(3_000),
      statusChanged: false,
    })
    expect(await screen.findByText('북위 35.9000, 동경 128.6000')).toBeVisible()
    expect(screen.getByText('위치를 받았어요(오차 약 8m)')).toBeVisible()
    expect(screen.getByText(/^알림 번호:/).textContent).toBe(announced)

    // 더 이른 응답(시각으로 비교)은 무시한다. 지난 알림의 응답은 카드를 바꾸지 않는다.
    sink.send('reply-changed', {
      alertId: 5,
      childId: 10,
      status: 'SAFE',
      location: null,
      respondedAt: new Date(Date.now() - 60_000).toISOString(),
      statusChanged: true,
    })
    sink.send('reply-changed', {
      alertId: 3,
      childId: 10,
      status: 'SAFE',
      location: null,
      respondedAt: later(4_000),
      statusChanged: true,
    })
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        '김아이에게서 괜찮아요 응답이 왔어요.',
      ),
    )
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('긴급')
    expect(screen.getByText('북위 35.9000, 동경 128.6000')).toBeVisible()
  })

  it('응답 없음 이벤트는 응답대기로 보여 주고, 응답한 아이의 응답 없음은 무시한다', async () => {
    alertsResponse([child(10, '김아이')])
    const stream = controlledStream()
    renderGuardian()
    const sink = await stream.sinkAt(0)
    sink.send('connected', {})
    await findMode('waiting')
    expect(childItem('김아이')).toHaveTextContent('응답 기다리는 중')

    // 실제 backend 처럼 9자리 소수 시각이다.
    sink.send('no-response', {
      alertId: 5,
      childId: 10,
      remindCount: 1,
      maxRemindCount: 2,
      remindedAt: new Date().toISOString().replace('Z', '535311Z'),
      last: false,
    })
    await waitFor(() =>
      expect(childItem('김아이')).toHaveTextContent('응답 없음, 재알림 1번'),
    )
    expect(screen.getByRole('status')).toHaveTextContent(
      '김아이에게서 아직 응답이 없어요. 재알림 1번째예요.',
    )

    sink.send('reply-changed', {
      alertId: 5,
      childId: 10,
      status: 'SAFE',
      location: null,
      respondedAt: later(1_000),
      statusChanged: true,
    })
    await findMode('safe')
    sink.send('no-response', {
      alertId: 5,
      childId: 10,
      remindCount: 2,
      maxRemindCount: 2,
      remindedAt: later(2_000),
      last: true,
    })
    // 응답 없음은 무시해도, 응답 전에 있었던 응답 없음은 기록에 남는다.
    const records = within(screen.getByRole('list', { name: '최근 기록' }))
    expect(records.getAllByRole('listitem')[0]).toHaveTextContent(
      '김아이에게서 괜찮아요 응답이 왔어요.',
    )
    expect(
      records.getByText('김아이에게서 아직 응답이 없어요. 재알림 1번째예요.'),
    ).toBeVisible()
    expect(childItem('김아이')).toHaveTextContent('괜찮아요')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('안전')
  })

  it('모르는 알림의 이벤트가 오면 초기 조회를 다시 부른다', async () => {
    const stream = controlledStream()
    const alertRequests = countRequests(ALERTS_PATH)
    renderGuardian()
    const sink = await stream.sinkAt(0)
    sink.send('connected', {})
    await findMode('emergency')
    expect(alertRequests.value).toBe(1)

    sink.send('reply-changed', {
      alertId: 99,
      childId: 10,
      status: 'SAFE',
      location: null,
      respondedAt: new Date().toISOString(),
      statusChanged: true,
    })
    await waitFor(() => expect(alertRequests.value).toBe(2))
  })

  it('끊기면 이전 상태를 두고 다시 연결하며, connected 뒤 초기 조회를 다시 부른다', async () => {
    const stream = controlledStream()
    const alertRequests = countRequests(ALERTS_PATH)
    renderGuardian()
    const first = await stream.sinkAt(0)
    first.send('connected', {})
    await findMode('emergency')

    first.close()
    expect(
      await screen.findByText('연결이 끊겨 다시 연결하는 중이에요.'),
    ).toBeVisible()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('긴급')
    // 1초(±20%) 뒤에 다시 연다.
    const second = await stream.sinkAt(1)
    expect(alertRequests.value).toBe(1)
    second.send('connected', {})
    await waitFor(() => expect(alertRequests.value).toBe(2))
    await waitFor(() =>
      expect(
        screen.queryByText('연결이 끊겨 다시 연결하는 중이에요.'),
      ).not.toBeInTheDocument(),
    )
    expect(stream.sinks).toHaveLength(2)
  })

  it('스트림이 401 이면 토큰을 지우고 로그인 화면으로 가며 다시 열지 않는다 (scenario=guardian-unauthorized)', async () => {
    server.use(...scenarios['guardian-unauthorized'])
    const streamRequests = countRequests(EVENTS_PATH)
    renderGuardian()
    expect(
      await screen.findByRole('heading', { level: 1, name: '보호자 로그인' }),
    ).toBeInTheDocument()
    expect(getAccessToken()).toBeNull()
    await new Promise((resolve) => setTimeout(resolve, 1_500))
    expect(streamRequests.value).toBe(1)
  })

  it('스트림이 403 이면 다시 열지 않고 멈췄다고 알린다', async () => {
    const streamRequests = countRequests(EVENTS_PATH)
    server.use(http.get(EVENTS_PATH, () => problem(403, 'FORBIDDEN', '...')))
    renderGuardian()
    await findMode('error')
    expect(
      screen.getByText('아이 상태를 실시간으로 받지 못하고 있어요.'),
    ).toBeVisible()
    expect(screen.getByText('연결: stopped')).toBeVisible()
    expect(getAccessToken()).not.toBeNull()
    await new Promise((resolve) => setTimeout(resolve, 1_500))
    expect(streamRequests.value).toBe(1)
  })

  it('첫 조회가 실패하면 오류이고, 다시 불러올 수 있다', async () => {
    server.use(
      http.get(ALERTS_PATH, () =>
        problem(500, 'INTERNAL_ERROR', '잠시 후 다시 시도해 주세요.'),
      ),
    )
    const { user } = renderGuardian()
    await findMode('error')
    expect(screen.getByText('문제: error')).toBeVisible()

    server.resetHandlers()
    await user.click(screen.getByRole('button', { name: '다시 불러오기' }))
    expect(await findMode('emergency')).toBeVisible()
  })

  it('다시 부른 조회가 실패하면 이전 상태를 두고 알린다', async () => {
    const stream = controlledStream()
    renderGuardian()
    const sink = await stream.sinkAt(0)
    sink.send('connected', {})
    await findMode('emergency')

    server.use(
      http.get(ALERTS_PATH, () =>
        problem(500, 'INTERNAL_ERROR', '잠시 후 다시 시도해 주세요.'),
      ),
    )
    // 모르는 알림이라 다시 부른다.
    sink.send('no-response', {
      alertId: 99,
      childId: 10,
      remindCount: 1,
      maxRemindCount: 2,
      remindedAt: new Date().toISOString(),
      last: false,
    })
    expect(await screen.findByText('문제: error')).toBeVisible()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('긴급')
  })

  it('스트림을 못 열면 오프라인 오류이고, 다시 불러오기는 기다리지 않고 다시 연다 (scenario=offline)', async () => {
    server.use(...scenarios.offline)
    const streamRequests = countRequests(EVENTS_PATH)
    const { user } = renderGuardian()
    await findMode('error')
    expect(screen.getByText('문제: offline')).toBeVisible()
    // 두 번째로 못 열면 다음 재연결은 2초(±20%) 뒤다. 그 전에 누른다.
    await waitFor(() => expect(streamRequests.value).toBeGreaterThan(1))
    const before = streamRequests.value

    server.resetHandlers()
    await user.click(screen.getByRole('button', { name: '다시 불러오기' }))
    expect(await findMode('emergency')).toBeVisible()
    expect(streamRequests.value).toBe(before + 1)
  })

  it('화면을 떠나면 스트림을 끊고, 기다리던 재연결도 지운다', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const stream = controlledStream()
    const { user } = renderGuardian()
    const sink = await stream.sinkAt(0)
    sink.send('connected', {})
    await findMode('emergency')
    const signals = streamSignals(fetchSpy)
    expect(signals).toHaveLength(1)
    expect(signals[0]!.aborted).toBe(false)

    // 끊겨 재연결을 기다리는 사이 화면을 떠난다.
    sink.close()
    await screen.findByText('연결이 끊겨 다시 연결하는 중이에요.')
    await user.click(screen.getByRole('link', { name: '기록' }))
    await screen.findByRole('heading', { level: 1, name: '기록 화면' })
    expect(signals[0]!.aborted).toBe(true)
    await new Promise((resolve) => setTimeout(resolve, 1_500))
    expect(stream.sinks).toHaveLength(1)
  })

  it('로그아웃하면 스트림을 끊는다', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const { user } = renderGuardian()
    await findMode('emergency')
    await user.click(screen.getByRole('button', { name: '로그아웃' }))
    await screen.findByRole('heading', { level: 1, name: '보호자 로그인' })
    const signals = streamSignals(fetchSpy)
    expect(signals.length).toBeGreaterThan(0)
    expect(signals.every((signal) => signal.aborted)).toBe(true)
  })

  it('StrictMode 에서도 열린 스트림은 하나다', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    setAccessToken(guardianToken())
    const queryClient = createQueryClient()
    onTestFinished(() => queryClient.clear())
    const router = createMemoryRouter(routes, {
      initialEntries: ['/guardian'],
    })
    render(
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </StrictMode>,
    )
    await findMode('emergency')
    const open = streamSignals(fetchSpy).filter((signal) => !signal.aborted)
    expect(open).toHaveLength(1)
  })

  it('안전(P-03) 화면은 마지막 응답 뒤 30분이 지나면 화면을 연 채로 대기로 돌아간다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    alertsResponse([child(10, '김아이', { reply: reply('SAFE') })])
    setAccessToken(guardianToken())
    renderWithProviders(routes, { initialEntries: ['/guardian'] })
    await findMode('safe')

    await act(() => vi.advanceTimersByTimeAsync(REPLIED_ALERT_HOLD_MS - 60_000))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('안전')

    await act(() => vi.advanceTimersByTimeAsync(60_000))
    expect(await findMode('idle')).toBeVisible()
    expect(
      within(screen.getByRole('list', { name: '최근 기록' })).queryAllByRole(
        'listitem',
      ),
    ).toEqual([])
  })

  it('이미 30분이 지난 안전 알림은 처음부터 대기다', async () => {
    alertsResponse([
      child(10, '김아이', {
        reply: {
          alertId: 5,
          status: 'SAFE',
          location: NULL,
          respondedAt: new Date(
            Date.now() - REPLIED_ALERT_HOLD_MS - 60_000,
          ).toISOString(),
        },
      }),
    ])
    renderGuardian()
    await findMode('idle')
  })

  it('안전에서 dismiss 하면 대기가 되고, 아이가 도와줘요로 바꾸거나 다시 괜찮아요로 답하면 현황이 다시 뜬다', async () => {
    alertsResponse([child(10, '김아이', { reply: reply('SAFE') })])
    const stream = controlledStream()
    const { user } = renderGuardian()
    const sink = await stream.sinkAt(0)
    sink.send('connected', {})
    await findMode('safe')

    await user.click(screen.getByRole('button', { name: '확인했어요' }))
    expect(await findMode('idle')).toBeVisible()

    sink.send('reply-changed', {
      alertId: 5,
      childId: 10,
      status: 'HELP',
      location: mockHelpLocation,
      respondedAt: later(1_000),
      statusChanged: true,
    })
    expect(await findMode('emergency')).toBeVisible()

    // 긴급 상태에서는 dismiss 해도 닫히지 않는다.
    await user.click(screen.getByRole('button', { name: '확인했어요' }))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('긴급')

    // 다시 괜찮아요로 바뀌면 새 응답 시각이라 안전 화면이 다시 열린다.
    sink.send('reply-changed', {
      alertId: 5,
      childId: 10,
      status: 'SAFE',
      location: null,
      respondedAt: later(2_000),
      statusChanged: true,
    })
    expect(await findMode('safe')).toBeVisible()
  })
})
