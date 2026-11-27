import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse, delay } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { setPushEnvironment } from '@/features/push/environment'
import { DONE_HOLD_MS, PushOptInCard } from '@/features/push/ui/PushOptInCard'
import { server } from '@/mocks/node'
import { mockPushSubscriptions } from '@/mocks/push'
import { createFakePushEnvironment } from '@/mocks/push-environment'
import { scenarios } from '@/mocks/scenarios'
import { childToken, guardianToken } from '@/mocks/token'
import { setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

function renderCard(
  role: 'CHILD' | 'GUARDIAN',
  placement: 'home' | 'settings',
  options: Parameters<typeof createFakePushEnvironment>[0] = {},
) {
  setPushEnvironment(createFakePushEnvironment(options))
  setAccessToken(role === 'CHILD' ? childToken(10) : guardianToken())
  const user = userEvent.setup()
  return {
    user,
    ...renderWithProviders([
      {
        path: '/',
        element: <PushOptInCard role={role} placement={placement} />,
      },
    ]),
  }
}

const region = () => screen.getByRole('region', { name: '재난 알림 받기' })

const cardIcon = () => region().querySelector('[data-icon]')

describe('PushOptInCard', () => {
  it('켜기 전에는 종, 켠 뒤에는 체크 아이콘을 보여 준다', async () => {
    const { user } = renderCard('GUARDIAN', 'home')
    expect(cardIcon()).toHaveAttribute('data-icon', 'bell')
    await user.click(screen.getByRole('button', { name: '알림 켜기' }))
    await screen.findByText('알림을 켰어요.')
    expect(cardIcon()).toHaveAttribute('data-icon', 'check')
  })

  it('설정에서 이미 켜져 있으면 체크 아이콘을 보여 준다', () => {
    renderCard('GUARDIAN', 'settings', { permission: 'granted' })
    expect(cardIcon()).toHaveAttribute('data-icon', 'check')
  })

  it.each([
    ['거절', { permission: 'denied' as const }],
    ['iOS 브라우저', { support: 'ios-browser' as const }],
  ])(
    '%s 처럼 알림이 오지 않는 상태는 경고 아이콘을 보여 준다',
    (_, options) => {
      renderCard('GUARDIAN', 'settings', options)
      expect(cardIcon()).toHaveAttribute('data-icon', 'warning')
    },
  )

  it('저장에 실패하면 경고 아이콘을 보여 준다', async () => {
    server.use(...scenarios['push-error'])
    const { user } = renderCard('CHILD', 'home')
    await user.click(screen.getByRole('button', { name: '알림 켜기' }))
    await screen.findByRole('button', { name: '다시 해 보기' })
    expect(cardIcon()).toHaveAttribute('data-icon', 'warning')
  })

  it('prompt 에서 알림 켜기를 누르면 구독을 등록하고 알림을 켰어요 를 알린다', async () => {
    const { user } = renderCard('CHILD', 'home')
    expect(
      screen.getByText('앱을 닫아도 재난 알림이 오면 바로 알려 줘요.'),
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: '알림 켜기' }))
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('알림을 켰어요.'),
    )
    expect(
      screen.queryByRole('button', { name: '알림 켜기' }),
    ).not.toBeInTheDocument()
    expect(mockPushSubscriptions().size).toBe(1)
  })

  it('켜는 중에는 버튼이 비활성이고 aria-busy 다', async () => {
    server.use(
      http.put('/api/push/subscriptions', async () => {
        await delay(200)
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const { user } = renderCard('GUARDIAN', 'home')
    await user.click(screen.getByRole('button', { name: '알림 켜기' }))
    const busy = screen.getByRole('button', { name: '켜는 중...' })
    expect(busy).toBeDisabled()
    expect(busy).toHaveAttribute('aria-busy', 'true')
    await screen.findByRole('status')
  })

  it('보호자 문구는 높임말이다', () => {
    renderCard('GUARDIAN', 'home')
    expect(
      screen.getByText(
        '앱을 닫아도 아이에게 재난 알림이 가거나 아이가 응답하면 알려 드려요.',
      ),
    ).toBeVisible()
  })

  it('권한을 거절하면 다시 묻지 않고 어른에게 부탁하라고 안내한다', async () => {
    const { user } = renderCard('CHILD', 'home', { requestResult: 'denied' })
    await user.click(screen.getByRole('button', { name: '알림 켜기' }))
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        '알림이 꺼져 있어요. 어른에게 이 화면을 보여 주고 켜 달라고 해요.',
      ),
    )
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(mockPushSubscriptions().size).toBe(0)
  })

  it('거절한 뒤 휴대폰 설정에서 허용하고 돌아오면 알림 켜기 버튼이 나타난다 (#121)', () => {
    const env = createFakePushEnvironment({ permission: 'denied' })
    setPushEnvironment(env)
    setAccessToken(childToken(10))
    renderWithProviders([
      {
        path: '/',
        element: <PushOptInCard role="CHILD" placement="settings" />,
      },
    ])
    expect(region()).toHaveTextContent('알림이 꺼져 있어요.')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()

    env.setPermission('granted')
    const visibility = vi.spyOn(document, 'visibilityState', 'get')
    visibility.mockReturnValue('hidden')
    act(() => {
      window.dispatchEvent(new Event('visibilitychange'))
    })
    visibility.mockReturnValue('visible')
    act(() => {
      window.dispatchEvent(new Event('visibilitychange'))
    })

    expect(
      screen.getByRole('button', { name: '알림 켜기' }),
    ).toBeInTheDocument()
    expect(region()).not.toHaveTextContent('알림이 꺼져 있어요.')
  })

  it('홈 화면 앱에서 거절한 보호자에게는 휴대폰 설정을 안내한다', () => {
    renderCard('GUARDIAN', 'settings', {
      permission: 'denied',
      displayMode: 'standalone',
    })
    expect(screen.getByRole('status')).toHaveTextContent(
      '알림이 꺼져 있어요. 휴대폰 설정에서 또리 알림을 켜 주세요.',
    )
  })

  it('브라우저 탭에서 거절한 보호자에게는 사이트 설정을 안내한다', () => {
    renderCard('GUARDIAN', 'settings', { permission: 'denied' })
    expect(screen.getByRole('status')).toHaveTextContent(
      '알림이 꺼져 있어요. 브라우저 주소창 옆 사이트 설정에서 알림을 허용해 주세요.',
    )
  })

  it('거절한 아이는 앱이든 탭이든 같은 문장으로 어른에게 보여 주라고 한다', () => {
    renderCard('CHILD', 'settings', {
      permission: 'denied',
      displayMode: 'standalone',
    })
    expect(screen.getByRole('status')).toHaveTextContent(
      '알림이 꺼져 있어요. 어른에게 이 화면을 보여 주고 켜 달라고 해요.',
    )
  })

  it('iOS 브라우저면 홈 화면에 추가하라고 안내하고 버튼이 없다', () => {
    renderCard('CHILD', 'home', { support: 'ios-browser' })
    expect(screen.getByRole('status')).toHaveTextContent(
      '홈 화면에 추가해야 알림이 와요. 어른과 함께 해요.',
    )
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('iOS 브라우저의 보호자에게는 공유 버튼 모양까지 알려 준다', () => {
    renderCard('GUARDIAN', 'home', { support: 'ios-browser' })
    expect(screen.getByRole('status')).toHaveTextContent(
      '홈 화면에 추가하면 알림을 받을 수 있어요. 공유 버튼(네모에 위쪽 화살표 모양)을 누르고 홈 화면에 추가를 골라 주세요.',
    )
  })

  it('공개키가 503 이면 지금은 알림을 켤 수 없어요 와 다시 해 보기를 보여 준다', async () => {
    server.use(...scenarios['push-unavailable'])
    const { user } = renderCard('CHILD', 'home')
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        '지금은 알림을 켤 수 없어요. 잠시 뒤에 다시 해 봐요.',
      ),
    )
    server.resetHandlers()
    await user.click(screen.getByRole('button', { name: '다시 해 보기' }))
    expect(
      await screen.findByRole('button', { name: '알림 켜기' }),
    ).toBeVisible()
  })

  it('아이도 등록이 실패하면 같은 중립 문장을 해요체로 본다', async () => {
    server.use(...scenarios['push-error'])
    const { user } = renderCard('CHILD', 'home')
    await user.click(screen.getByRole('button', { name: '알림 켜기' }))
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        '지금은 알림을 켜지 못했어요. 조금 뒤에 다시 눌러 줘요.',
      ),
    )
  })

  it('등록이 500 이면 다시 해 보기로 다시 시도할 수 있다', async () => {
    server.use(...scenarios['push-error'])
    const { user } = renderCard('GUARDIAN', 'home')
    await user.click(screen.getByRole('button', { name: '알림 켜기' }))
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        '지금은 알림을 켜지 못했어요. 조금 뒤에 다시 눌러 주세요.',
      ),
    )
    server.resetHandlers()
    await user.click(screen.getByRole('button', { name: '다시 해 보기' }))
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('알림을 켰어요.'),
    )
    expect(mockPushSubscriptions().size).toBe(1)
  })

  it('홈은 granted 면 카드를 숨긴다', () => {
    renderCard('CHILD', 'home', { permission: 'granted' })
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })

  it('알림을 지원하지 않는 휴대폰의 아이에게는 어른에게 보여 주라는 경고 카드를 보여 주고 버튼은 없다', () => {
    renderCard('CHILD', 'home', { support: 'unsupported' })
    expect(region()).toHaveTextContent(
      '이 휴대폰에서는 알림이 오지 않아요. 어른에게 보여 줘요.',
    )
    expect(cardIcon()).toHaveAttribute('data-icon', 'warning')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('보호자는 unsupported 안내를 본다', () => {
    renderCard('GUARDIAN', 'home', { support: 'unsupported' })
    expect(
      screen.getByText(
        '이 브라우저에서는 알림을 받을 수 없어요. 크롬이나 사파리로 열어 주세요.',
      ),
    ).toBeVisible()
  })

  it('아이는 홈이든 설정이든 text-body-sm, 보호자 설정은 text-meta 로 쓴다', () => {
    const text = '앱을 닫아도 재난 알림이 오면 바로 알려 줘요.'
    const home = renderCard('CHILD', 'home')
    expect(screen.getByText(text)).toHaveClass('text-body-sm')
    home.unmount()
    const settings = renderCard('CHILD', 'settings')
    expect(screen.getByText(text)).toHaveClass('text-body-sm')
    settings.unmount()
    renderCard('GUARDIAN', 'settings')
    expect(
      screen.getByText(
        '앱을 닫아도 아이에게 재난 알림이 가거나 아이가 응답하면 알려 드려요.',
      ),
    ).toHaveClass('text-meta')
  })

  it.each([
    [
      '브라우저 탭에서 거절',
      { permission: 'denied' as const },
      '어른께: 브라우저 주소창 옆 사이트 설정에서 알림을 허용해 주세요.',
    ],
    [
      '홈 화면 앱에서 거절',
      { permission: 'denied' as const, displayMode: 'standalone' as const },
      '어른께: 휴대폰 설정에서 또리 알림을 켜 주세요.',
    ],
    [
      'iOS 브라우저',
      { support: 'ios-browser' as const },
      '어른께: 공유 버튼(네모에 위쪽 화살표 모양)을 누르고 홈 화면에 추가를 골라 주세요.',
    ],
    [
      '알림 미지원',
      { support: 'unsupported' as const },
      '어른께: 휴대폰을 최신 버전으로 업데이트하거나 크롬이나 사파리로 열어 주세요.',
    ],
  ])(
    '아이 카드는 %s 일 때 어른이 할 일을 한 줄 더 알려 준다',
    (_, options, hint) => {
      renderCard('CHILD', 'settings', options)
      expect(region()).toHaveTextContent(hint)
    },
  )

  it('보호자 카드에는 어른께 안내를 따로 두지 않는다', () => {
    renderCard('GUARDIAN', 'settings', { permission: 'denied' })
    expect(region()).not.toHaveTextContent('어른께')
  })

  it('설정은 이미 켠 상태를 알림을 받고 있어요 로 보여 준다', () => {
    renderCard('GUARDIAN', 'settings', { permission: 'granted' })
    expect(region()).toHaveTextContent('알림을 받고 있어요.')
  })

  it('상태 안내 영역은 prompt 에서도 비어 있는 채로 붙어 있다가 같은 요소에 문장이 채워진다', async () => {
    const { user } = renderCard('CHILD', 'home')
    const status = screen.getByRole('status')
    expect(status).toBeEmptyDOMElement()
    await user.click(screen.getByRole('button', { name: '알림 켜기' }))
    await screen.findByText('알림을 켰어요.')
    expect(screen.getByRole('status')).toBe(status)
  })

  it('버튼에 포커스가 있다가 사라지면 상태 문장으로 포커스가 옮겨 간다', async () => {
    const { user } = renderCard('GUARDIAN', 'home')
    await user.click(screen.getByRole('button', { name: '알림 켜기' }))
    const status = await screen.findByText('알림을 켰어요.')
    expect(status).toHaveFocus()
    expect(status).toHaveAttribute('tabindex', '-1')
  })

  it('버튼에 포커스가 없었다면 문장이 바뀌어도 포커스를 가져가지 않는다', async () => {
    server.use(
      http.put('/api/push/subscriptions', async () => {
        await delay(100)
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const { user } = renderCard('GUARDIAN', 'home')
    await user.click(screen.getByRole('button', { name: '알림 켜기' }))
    const other = document.body.appendChild(document.createElement('button'))
    other.focus()
    await screen.findByText('알림을 켰어요.')
    expect(other).toHaveFocus()
    other.remove()
  })

  it('버튼이 비활성화되며 포커스를 잃는 브라우저에서도 결과 문장으로 포커스가 옮겨 간다', async () => {
    server.use(
      http.put('/api/push/subscriptions', async () => {
        await delay(100)
        return new HttpResponse(null, { status: 204 })
      }),
    )
    const { user } = renderCard('GUARDIAN', 'home')
    const button = screen.getByRole('button', { name: '알림 켜기' })
    await user.click(button)
    // 비활성화된 버튼에서 포커스가 빠지는 브라우저(blur 발생)를 흉내 낸다.
    fireEvent.focusOut(button)
    const status = await screen.findByText('알림을 켰어요.')
    expect(status).toHaveFocus()
  })

  it('처음부터 거절 상태인 카드는 포커스를 옮기지 않는다', () => {
    renderCard('GUARDIAN', 'settings', { permission: 'denied' })
    expect(screen.getByRole('status')).not.toHaveFocus()
  })

  it('홈에서 알림을 켜면 결과 문장을 잠깐 보여 준 뒤 카드가 접혀 사라진다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    renderCard('CHILD', 'home')
    fireEvent.click(screen.getByRole('button', { name: '알림 켜기' }))
    await screen.findByText('알림을 켰어요.')
    // 문장이 보인 뒤에야 접기 타이머를 거는 effect 가 돌 수 있다. 비동기로 시간을 넘겨 그 effect 가 먼저 돌게 한다.
    await act(() => vi.advanceTimersByTimeAsync(DONE_HOLD_MS))
    expect(region().parentElement?.parentElement).toHaveClass(
      'animate-collapse',
    )
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })

  it('홈에서 켜서 접힌 카드도 권한을 끄고 돌아오면 경고로 다시 나온다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const env = createFakePushEnvironment()
    setPushEnvironment(env)
    setAccessToken(childToken(10))
    renderWithProviders([
      { path: '/', element: <PushOptInCard role="CHILD" placement="home" /> },
    ])
    fireEvent.click(screen.getByRole('button', { name: '알림 켜기' }))
    await screen.findByText('알림을 켰어요.')
    await act(() => vi.advanceTimersByTimeAsync(DONE_HOLD_MS + 1000))
    expect(screen.queryByRole('region')).not.toBeInTheDocument()

    env.setPermission('denied')
    const visibility = vi.spyOn(document, 'visibilityState', 'get')
    visibility.mockReturnValue('hidden')
    act(() => {
      window.dispatchEvent(new Event('visibilitychange'))
    })
    visibility.mockReturnValue('visible')
    act(() => {
      window.dispatchEvent(new Event('visibilitychange'))
    })

    expect(region()).toHaveTextContent('알림이 꺼져 있어요.')
    expect(region().parentElement?.parentElement).not.toHaveClass(
      'animate-collapse',
    )
  })

  it('설정에서는 알림을 켠 뒤에도 카드가 남아 있다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    renderCard('GUARDIAN', 'settings')
    fireEvent.click(screen.getByRole('button', { name: '알림 켜기' }))
    await screen.findByText('알림을 켰어요.')
    act(() => {
      vi.advanceTimersByTime(DONE_HOLD_MS + 1000)
    })
    expect(region()).toHaveTextContent('알림을 켰어요.')
  })

  it.each([
    [
      'CHILD' as const,
      '삼성 인터넷에서는 알림이 안 올 수 있어요. 어른에게 크롬으로 설치해 달라고 해요.',
    ],
    [
      'GUARDIAN' as const,
      '삼성 인터넷에서는 알림이 안 올 수 있어요. 크롬에서 열고 메뉴의 앱 설치로 설치해 주세요.',
    ],
  ])(
    '%s 가 삼성 인터넷이면 누르기 전에 크롬 설치를 안내하고 버튼은 남긴다',
    (role, message) => {
      renderCard(role, 'home', { samsungBrowser: true })
      expect(screen.getByText(message)).toBeVisible()
      expect(screen.getByRole('button', { name: '알림 켜기' })).toBeEnabled()
    },
  )

  it('삼성 인터넷에서 켜기에 실패하면 크롬 설치 안내와 다시 해 보기를 보여 준다', async () => {
    server.use(...scenarios['push-error'])
    const { user } = renderCard('GUARDIAN', 'home', { samsungBrowser: true })
    await user.click(screen.getByRole('button', { name: '알림 켜기' }))
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        '삼성 인터넷에서는 알림이 안 올 수 있어요. 크롬에서 열고 메뉴의 앱 설치로 설치해 주세요.',
      ),
    )
    expect(screen.getByRole('button', { name: '다시 해 보기' })).toBeVisible()
  })
})
