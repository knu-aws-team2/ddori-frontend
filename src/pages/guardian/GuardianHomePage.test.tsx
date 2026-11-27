import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/routes'
import { setPushEnvironment } from '@/features/push/environment'
import { problem } from '@/mocks/auth'
import { mockHelpLocation } from '@/mocks/guardian-alerts'
import { server } from '@/mocks/node'
import { createFakePushEnvironment } from '@/mocks/push-environment'
import { scenarios } from '@/mocks/scenarios'
import { sseResponse, type SseSink } from '@/mocks/sse'
import { guardianToken } from '@/mocks/token'
import { getAccessToken, setAccessToken } from '@/shared/api/access-token'
import type { components } from '@/shared/api/schema'
import { renderWithProviders } from '@/shared/test/render-with-providers'

type GuardianAlertResponse = components['schemas']['GuardianAlertResponse']
type ChildReply = components['schemas']['ChildReply']

const ALERTS_PATH = '/api/guardians/me/alerts'
const EVENTS_PATH = '/api/guardians/me/events'
// backend 는 없는 값을 null 로 준다. 명세 타입에는 null 이 없어 바꿔 넣는다.
const NULL = null as unknown as undefined

function renderGuardianHome() {
  setAccessToken(guardianToken())
  const user = userEvent.setup()
  return {
    user,
    ...renderWithProviders(routes, { initialEntries: ['/guardian'] }),
  }
}

const heroTitle = (name: string) =>
  screen.findByRole('heading', { level: 2, name })

const recordItems = () =>
  within(screen.getByRole('list', { name: '최근 기록' }))
    .getAllByRole('listitem')
    .map((li) => li.textContent)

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

const reply = (status: 'SAFE' | 'HELP') => ({
  alertId: 5,
  status,
  location: NULL,
  respondedAt: new Date().toISOString(),
})

const later = (ms: number) => new Date(Date.now() + ms).toISOString()

/** 테스트가 이벤트를 직접 보내는 스트림. */
function controlledStream() {
  const sinks: SseSink[] = []
  server.use(
    http.get(EVENTS_PATH, ({ request }) =>
      sseResponse(request, (sink) => {
        sinks.push(sink)
      }),
    ),
  )
  return async () => {
    await waitFor(() => expect(sinks.length).toBeGreaterThan(0))
    return sinks[0]!
  }
}

// 히어로 카드의 캐릭터 이름. 긴급만 놀라서 달리는 리리다(#155)
const heroCharacter = () =>
  document
    .querySelector('section[data-tone] img[data-character]')
    ?.getAttribute('data-character')

describe('GuardianHomePage', () => {
  it('접근성용 h1 과 보호자 머리글(이름, 아이 보호자 배지, 설정 링크)을 보여 준다', async () => {
    renderGuardianHome()
    expect(
      screen.getByRole('heading', { level: 1, name: '보호자 화면' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('김보호')).toBeVisible()
    expect(await screen.findByText('김아이 보호자')).toBeVisible()
    expect(
      screen.queryByRole('button', { name: '알림' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: '설정' })).toHaveAttribute(
      'href',
      '/guardian/settings',
    )
  })

  it('알림이 없으면 대기(P-01) 리리 인사를 보여 주고 기록은 두지 않는다', async () => {
    server.use(...scenarios.empty)
    renderGuardianHome()
    expect(await heroTitle('안녕! 나는 안전친구 리리야')).toBeVisible()
    expect(screen.getByText('재난문자가 오면 알려 드려요!')).toBeVisible()
    expect(heroCharacter()).toBe('riri')
    expect(
      screen.queryByRole('heading', { name: '최근 기록' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByText(/재난문자를 아이가 받았어요/)).toBeNull()
  })

  it('대기 화면에만 재난 알림 받기 카드를 둔다', async () => {
    setPushEnvironment(createFakePushEnvironment())
    server.use(...scenarios.empty)
    const idle = renderGuardianHome()
    await heroTitle('안녕! 나는 안전친구 리리야')
    expect(screen.getByRole('region', { name: '재난 알림 받기' })).toBeVisible()
    idle.unmount()

    server.resetHandlers()
    renderGuardianHome()
    await heroTitle('김아이 도와줘요!')
    expect(
      screen.queryByRole('region', { name: '재난 알림 받기' }),
    ).not.toBeInTheDocument()
  })

  it('응답 전이면 응답대기(P-02), 재알림 횟수를 쉼표로 보여 준다', async () => {
    alertsResponse([
      child(10, '김아이', {
        remindCount: 1,
        noResponseSince: later(1_000),
      }),
    ])
    renderGuardianHome()
    expect(await heroTitle('재난문자를 받았어요')).toBeVisible()
    expect(screen.getByText('응답 기다리는 중, 재알림 1회')).toBeVisible()
    // 정보 줄과 최근 기록에 같은 글이 있다.
    expect(screen.getAllByText('지진 재난문자를 아이가 받았어요')).toHaveLength(
      2,
    )
    expect(recordItems()).toEqual([
      expect.stringContaining('아직 응답이 없어요. 재알림 1번째예요.'),
      expect.stringContaining('지진 재난문자를 아이가 받았어요'),
    ])
  })

  it('재알림이 없으면 "응답 기다리는 중"만 쓴다', async () => {
    alertsResponse([child(10, '김아이')])
    renderGuardianHome()
    expect(await heroTitle('재난문자를 받았어요')).toBeVisible()
    expect(screen.getByText('응답 기다리는 중')).toBeVisible()
  })

  it('모두 괜찮아요면 안전(P-03)이고, 아이가 여럿이면 아이별 상태 줄을 둔다', async () => {
    alertsResponse([
      child(10, '김아이', { reply: reply('SAFE') }),
      child(11, '김둘째', { reply: reply('SAFE') }),
    ])
    renderGuardianHome()
    expect(await heroTitle('김아이 안전해요!')).toBeVisible()
    expect(screen.getByText('괜찮아요 응답이 왔어요.')).toBeVisible()
    const rows = within(screen.getByRole('list', { name: '아이별 상태' }))
    expect(rows.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      '김아이괜찮아요',
      '김둘째괜찮아요',
    ])
    expect(screen.getByRole('button', { name: '확인했어요' })).toBeVisible()
  })

  it('안전(P-03)에서 확인했어요를 누르면 평상시(P-01)로 돌아가고, 도와줘요로 바뀌면 긴급(P-04)이 다시 뜬다', async () => {
    alertsResponse([child(10, '김아이', { reply: reply('SAFE') })])
    const sinkOf = controlledStream()
    const { user } = renderGuardianHome()
    const sink = await sinkOf()
    sink.send('connected', {})
    expect(await heroTitle('김아이 안전해요!')).toBeVisible()

    await user.click(screen.getByRole('button', { name: '확인했어요' }))
    expect(await heroTitle('안녕! 나는 안전친구 리리야')).toBeVisible()
    expect(screen.getByRole('main')).toHaveFocus()
    expect(
      screen.queryByRole('button', { name: '확인했어요' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: '최근 기록' }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('김아이 보호자')).toBeVisible()

    sink.send('reply-changed', {
      alertId: 5,
      childId: 10,
      status: 'HELP',
      location: mockHelpLocation,
      respondedAt: later(1_000),
      statusChanged: true,
    })
    expect(await heroTitle('김아이 도와줘요!')).toBeVisible()
    expect(
      screen.queryByRole('button', { name: '확인했어요' }),
    ).not.toBeInTheDocument()
  })

  it('응답대기(P-02)와 긴급(P-04)에서는 확인했어요 버튼을 두지 않는다', async () => {
    alertsResponse([child(10, '김아이')])
    const first = renderGuardianHome()
    expect(await heroTitle('재난문자를 받았어요')).toBeVisible()
    expect(
      screen.queryByRole('button', { name: '확인했어요' }),
    ).not.toBeInTheDocument()
    first.unmount()

    server.resetHandlers()
    renderGuardianHome()
    expect(await heroTitle('김아이 도와줘요!')).toBeVisible()
    expect(
      screen.queryByRole('button', { name: '확인했어요' }),
    ).not.toBeInTheDocument()
  })

  it('도와줘요면 긴급(P-04)이고 위치 요약, 받은 시각, 지도 자리를 보여 준다 (scenario=default)', async () => {
    const { user } = renderGuardianHome()
    expect(await heroTitle('김아이 도와줘요!')).toBeVisible()
    // 긴급 카드는 진한 빨강이고, 위치 요약은 위치 카드에만 한 번 쓴다
    expect(document.querySelector('section[data-tone]')).toHaveAttribute(
      'data-tone',
      'danger',
    )
    // 웃는 리리 대신 놀라서 달리는 리리다(#155)
    expect(heroCharacter()).toBe('riri-urgent')
    expect(screen.getByText('아이 위치를 확인해 주세요.')).toBeVisible()
    expect(screen.getAllByText('위치를 받았어요(오차 약 25m)')).toHaveLength(1)
    const location = screen.getByRole('region', { name: '김아이 위치' })
    expect(
      within(location).getByText('위치를 받았어요(오차 약 25m)'),
    ).toBeVisible()
    expect(within(location).getByText(/에 받았어요$/)).toBeVisible()
    const coordinates = within(location).getByText(
      '북위 35.8858, 동경 128.5828',
    )
    expect(coordinates).not.toBeVisible()
    await user.click(within(location).getByText('위치 좌표'))
    expect(coordinates).toBeVisible()
    expect(location.querySelector('[data-map-placeholder]')).toBeInTheDocument()
    // 지도 밖으로 나가는 링크는 두지 않는다.
    expect(screen.queryByRole('link', { name: /지도/ })).toBeNull()
    expect(recordItems()).toEqual([
      expect.stringContaining('김아이에게서 도와줘요 응답이 왔어요.'),
      expect.stringContaining('지진 재난문자를 아이가 받았어요'),
    ])
    // 도와줘요 응답 줄만 빨간 톤으로 칠한다
    const rows = within(
      screen.getByRole('list', { name: '최근 기록' }),
    ).getAllByRole('listitem')
    expect(rows.map((li) => li.hasAttribute('data-help'))).toEqual([
      true,
      false,
    ])
  })

  it('도와줘요인데 위치가 없으면 못 받았다고 알리고 지도 자리를 두지 않는다', async () => {
    alertsResponse([
      child(10, '김아이', { reply: reply('SAFE') }),
      child(12, '이아이', { reply: reply('HELP') }),
    ])
    renderGuardianHome()
    expect(await heroTitle('이아이 도와줘요!')).toBeVisible()
    const location = screen.getByRole('region', { name: '이아이 위치' })
    expect(within(location).getByText(/위치를 못 받았어요/)).toBeVisible()
    expect(within(location).queryByText('위치 좌표')).toBeNull()
    expect(screen.queryByText(/북위/)).toBeNull()
    expect(document.querySelector('[data-map-placeholder]')).toBeNull()
    const rows = within(screen.getByRole('list', { name: '아이별 상태' }))
    expect(rows.getByText('도와줘요')).toBeVisible()
  })

  it('새 재난 알림(alert-received)이 오면 아이가 응답하기 전에도 대기(P-01)에서 응답대기(P-02)로 바로 바뀐다', async () => {
    let alerts: GuardianAlertResponse[] = []
    let alertRequests = 0
    server.use(
      http.get(ALERTS_PATH, () => {
        alertRequests += 1
        return HttpResponse.json(alerts)
      }),
    )
    const sinkOf = controlledStream()
    renderGuardianHome()
    const sink = await sinkOf()
    sink.send('connected', {})
    expect(await heroTitle('안녕! 나는 안전친구 리리야')).toBeVisible()
    expect(alertRequests).toBe(1)

    // backend 는 알림을 저장해 커밋한 뒤에 보낸다. 다시 부르면 응답 전인 새 알림이 있다.
    alerts = [
      {
        id: 12,
        disasterType: '지진',
        emergencyStep: '긴급재난',
        issuedAt: new Date().toISOString(),
        originalMessage: '[행정안전부] 지진',
        children: [child(10, '김아이')],
      },
    ]
    sink.send('alert-received', {
      alertId: 12,
      disasterType: '지진',
      issuedAt: alerts[0]!.issuedAt,
      childIds: [10],
    })
    expect(await heroTitle('재난문자를 받았어요')).toBeVisible()
    expect(screen.getByText('응답 기다리는 중')).toBeVisible()
    expect(alertRequests).toBe(2)

    // 같은 알림을 다시 받으면(다시 연결 등) 이미 있으니 다시 부르지 않는다.
    sink.send('alert-received', {
      alertId: 12,
      disasterType: '지진',
      issuedAt: alerts[0]!.issuedAt,
      childIds: [10],
    })
    sink.send('no-response', {
      alertId: 12,
      childId: 10,
      remindCount: 1,
      maxRemindCount: 2,
      remindedAt: new Date().toISOString(),
      last: false,
    })
    expect(
      await screen.findByText('응답 기다리는 중, 재알림 1회'),
    ).toBeVisible()
    expect(alertRequests).toBe(2)
  })

  it('guardian-live 처럼 이벤트가 오면 응답대기, 안전, 긴급으로 바뀌고 읽기 프로그램에 알린다', async () => {
    alertsResponse([child(10, '김아이')])
    const sinkOf = controlledStream()
    renderGuardianHome()
    const sink = await sinkOf()
    sink.send('connected', {})
    expect(await heroTitle('재난문자를 받았어요')).toBeVisible()

    sink.send('no-response', {
      alertId: 5,
      childId: 10,
      remindCount: 1,
      maxRemindCount: 2,
      remindedAt: new Date().toISOString(),
      last: false,
    })
    expect(
      await screen.findByText('응답 기다리는 중, 재알림 1회'),
    ).toBeVisible()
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
    expect(await heroTitle('김아이 안전해요!')).toBeVisible()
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
    expect(await heroTitle('김아이 도와줘요!')).toBeVisible()
    expect(screen.getByRole('alert')).toHaveTextContent(
      '김아이에게서 도와줘요 응답이 왔어요.',
    )
    expect(screen.getByRole('status')).toHaveTextContent('')
    expect(
      within(screen.getByRole('region', { name: '김아이 위치' })).getByText(
        /^위치를 받았어요/,
      ),
    ).toBeVisible()
  })

  it('대기 화면에 들어와도 긴급용 리리 그림을 미리 받기 시작한다 (#155)', async () => {
    // React 는 <img> 의 src 를 setAttribute 로 넣으므로, 이 setter 에는 new Image().src 로 넣은 값만 잡힌다.
    const spy = vi.spyOn(HTMLImageElement.prototype, 'src', 'set')
    // 단언이 실패해도 spy 를 풀어 뒤 테스트로 새지 않게 한다
    try {
      server.use(...scenarios.empty)
      renderGuardianHome()
      await heroTitle('안녕! 나는 안전친구 리리야')
      expect(spy.mock.calls.map(([src]) => String(src))).toContainEqual(
        expect.stringContaining('riri-urgent'),
      )
    } finally {
      spy.mockRestore()
    }
  })

  describe('상태가 바뀐 순간의 움직임 (#125)', () => {
    const ripples = () => [
      ...document.querySelectorAll<HTMLElement>('[data-hero-ripple]'),
    ]
    const freshRows = () =>
      within(screen.getByRole('list', { name: '최근 기록' }))
        .getAllByRole('listitem')
        .filter((li) => li.hasAttribute('data-fresh'))
        .map((li) => li.textContent)

    it('처음 열 때는 긴급이어도 원이 퍼지지 않고 기록 줄도 올라오지 않는다 (scenario=default)', async () => {
      renderGuardianHome()
      expect(await heroTitle('김아이 도와줘요!')).toBeVisible()
      expect(ripples()).toHaveLength(0)
      expect(freshRows()).toEqual([])
    })

    it('보는 동안 응답대기 → 안전 → 긴급으로 바뀌면 그때마다 원이 퍼지고, 새로 온 기록 줄만 올라온다', async () => {
      alertsResponse([child(10, '김아이')])
      const sinkOf = controlledStream()
      renderGuardianHome()
      const sink = await sinkOf()
      sink.send('connected', {})
      expect(await heroTitle('재난문자를 받았어요')).toBeVisible()
      expect(ripples()).toHaveLength(0)
      expect(freshRows()).toEqual([])

      // 같은 응답대기에서 재알림 횟수만 바뀌면 원은 퍼지지 않는다. 새 기록 줄은 올라온다.
      sink.send('no-response', {
        alertId: 5,
        childId: 10,
        remindCount: 1,
        maxRemindCount: 2,
        remindedAt: new Date().toISOString(),
        last: false,
      })
      expect(
        await screen.findByText('응답 기다리는 중, 재알림 1회'),
      ).toBeVisible()
      expect(ripples()).toHaveLength(0)
      expect(freshRows()).toEqual([
        expect.stringContaining('아직 응답이 없어요. 재알림 1번째예요.'),
      ])

      sink.send('reply-changed', {
        alertId: 5,
        childId: 10,
        status: 'SAFE',
        location: null,
        respondedAt: later(1_000),
        statusChanged: true,
      })
      expect(await heroTitle('김아이 안전해요!')).toBeVisible()
      expect(heroCharacter()).toBe('riri')
      const soft = ripples()
      expect(soft).toHaveLength(1)
      expect(soft[0]).toHaveClass('animate-hero-ripple-soft', 'bg-primary')
      expect(freshRows()).toContainEqual(
        expect.stringContaining('김아이에게서 괜찮아요 응답이 왔어요.'),
      )

      sink.send('reply-changed', {
        alertId: 5,
        childId: 10,
        status: 'HELP',
        location: mockHelpLocation,
        respondedAt: later(2_000),
        statusChanged: true,
      })
      expect(await heroTitle('김아이 도와줘요!')).toBeVisible()
      expect(heroCharacter()).toBe('riri-urgent')
      const urgent = ripples()
      expect(urgent).toHaveLength(2)
      for (const ripple of urgent) {
        expect(ripple).toHaveClass('animate-hero-ripple', 'bg-danger-muted')
      }
      // 처음 열 때 있던 줄은 끝까지 올라오지 않고, 새로 온 줄은 등장 움직임과 움직임 줄이기 클래스를 가진다.
      const items = within(
        screen.getByRole('list', { name: '최근 기록' }),
      ).getAllByRole('listitem')
      const initialRow = items.find((li) =>
        li.textContent?.includes('지진 재난문자를 아이가 받았어요'),
      )
      const freshRow = items.find((li) =>
        li.textContent?.includes('김아이에게서 도와줘요 응답이 왔어요.'),
      )
      expect(initialRow).not.toHaveAttribute('data-fresh')
      expect(initialRow).not.toHaveClass('animate-record-in')
      expect(freshRow).toHaveAttribute('data-fresh')
      expect(freshRow).toHaveClass(
        'animate-record-in',
        'motion-reduce:animate-none',
      )
    })

    it('대기에서 새 재난 알림이 오면 원이 한 번 퍼지고, 확인했어요로 대기에 돌아갈 때는 퍼지지 않는다', async () => {
      let alerts: GuardianAlertResponse[] = []
      server.use(http.get(ALERTS_PATH, () => HttpResponse.json(alerts)))
      const sinkOf = controlledStream()
      const { user } = renderGuardianHome()
      const sink = await sinkOf()
      sink.send('connected', {})
      expect(await heroTitle('안녕! 나는 안전친구 리리야')).toBeVisible()
      expect(ripples()).toHaveLength(0)

      alerts = [
        {
          id: 12,
          disasterType: '지진',
          emergencyStep: '긴급재난',
          issuedAt: new Date().toISOString(),
          originalMessage: '[행정안전부] 지진',
          children: [child(10, '김아이', { reply: reply('SAFE') })],
        },
      ]
      sink.send('alert-received', {
        alertId: 12,
        disasterType: '지진',
        issuedAt: alerts[0]!.issuedAt,
        childIds: [10],
      })
      expect(await heroTitle('김아이 안전해요!')).toBeVisible()
      expect(ripples()).toHaveLength(1)
      // 대기에서는 기록이 없었으니 새 알림의 기록은 모두 새로 온 줄이다.
      expect(freshRows()).toHaveLength(2)

      await user.click(screen.getByRole('button', { name: '확인했어요' }))
      expect(await heroTitle('안녕! 나는 안전친구 리리야')).toBeVisible()
      expect(ripples()).toHaveLength(0)
    })
  })

  it('불러오는 중이면 안내를 보여 준다 (scenario=loading)', async () => {
    server.use(...scenarios.loading)
    renderGuardianHome()
    expect(
      await screen.findByText('아이 상태를 불러오는 중이에요.'),
    ).toBeVisible()
  })

  it('불러오는 동안은 "보호자" 대신 Header 이름과 배지 자리에 막대를 둔다 (scenario=loading)', async () => {
    server.use(...scenarios.loading)
    renderGuardianHome()
    await screen.findByText('아이 상태를 불러오는 중이에요.')
    expect(screen.queryByText('보호자')).not.toBeInTheDocument()
    expect(
      document.querySelector('header [data-placeholder="name"]'),
    ).toBeInTheDocument()
    expect(
      document.querySelector('header [data-placeholder="badge"]'),
    ).toBeInTheDocument()
  })

  it('첫 조회가 실패하면 오류와 다시 불러오기를 보여 주고, 누르면 다시 받는다', async () => {
    server.use(
      http.get(ALERTS_PATH, () =>
        problem(500, 'INTERNAL_ERROR', '잠시 후 다시 시도해 주세요.'),
      ),
    )
    const { user } = renderGuardianHome()
    expect(
      await screen.findByText('아이 상태를 불러오지 못했어요.'),
    ).toBeVisible()

    server.resetHandlers()
    await user.click(
      screen.getByRole('button', { name: '아이 상태 다시 불러오기' }),
    )
    expect(await heroTitle('김아이 도와줘요!')).toBeVisible()
  })

  it('다시 부른 조회가 실패하면 이전 상태를 두고 다시 불러오기를 보여 준다', async () => {
    const sinkOf = controlledStream()
    renderGuardianHome()
    const sink = await sinkOf()
    sink.send('connected', {})
    expect(await heroTitle('김아이 도와줘요!')).toBeVisible()

    server.use(
      http.get(ALERTS_PATH, () =>
        problem(500, 'INTERNAL_ERROR', '잠시 후 다시 시도해 주세요.'),
      ),
    )
    // 모르는 알림이라 조회를 다시 부른다.
    sink.send('no-response', {
      alertId: 99,
      childId: 10,
      remindCount: 1,
      maxRemindCount: 2,
      remindedAt: new Date().toISOString(),
      last: false,
    })
    expect(
      await screen.findByText(
        '아이 상태를 새로 불러오지 못했어요. 마지막으로 불러온 상태예요.',
      ),
    ).toBeVisible()
    expect(
      screen.getByRole('heading', { level: 2, name: '김아이 도와줘요!' }),
    ).toBeVisible()
    expect(
      screen.getByRole('button', { name: '아이 상태 다시 불러오기' }),
    ).toBeVisible()
  })

  it('스트림을 못 열면 오프라인 안내를 보여 준다 (scenario=offline)', async () => {
    server.use(...scenarios.offline)
    renderGuardianHome()
    expect(
      await screen.findByText(
        '인터넷에 연결되어 있지 않아 아이 상태를 불러오지 못했어요.',
      ),
    ).toBeVisible()
    expect(
      screen.getByRole('button', { name: '아이 상태 다시 불러오기' }),
    ).toBeVisible()
    // 안내 상자가 이미 말하므로 연결 안내는 두지 않고, Header 에 "보호자"가 두 번 나오지 않는다.
    expect(
      screen.queryByText('연결이 끊겨 다시 연결하는 중이에요.'),
    ).not.toBeInTheDocument()
    await waitFor(() =>
      expect(
        within(screen.getByRole('banner')).getAllByText('보호자'),
      ).toHaveLength(1),
    )
  })

  it('끊기면 이전 상태를 두고 다시 연결 중이라고 알린다', async () => {
    const sinkOf = controlledStream()
    renderGuardianHome()
    const sink = await sinkOf()
    sink.send('connected', {})
    expect(await heroTitle('김아이 도와줘요!')).toBeVisible()
    sink.close()
    expect(
      await screen.findByText('연결이 끊겨 다시 연결하는 중이에요.'),
    ).toBeVisible()
    expect(
      screen.getByRole('heading', { level: 2, name: '김아이 도와줘요!' }),
    ).toBeVisible()
  })

  it('401 이면 토큰을 지우고 보호자 로그인으로 간다 (scenario=guardian-unauthorized)', async () => {
    server.use(...scenarios['guardian-unauthorized'])
    const { router } = renderGuardianHome()
    expect(
      await screen.findByRole('heading', { level: 1, name: '보호자 로그인' }),
    ).toBeInTheDocument()
    expect(getAccessToken()).toBeNull()
    expect(router.state.location.pathname).toBe('/login')
  })
})
