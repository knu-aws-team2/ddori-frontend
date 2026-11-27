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
        '알림이 꺼져 있어요. 어른에게 설정에서 켜 달라고 해요.',
      ),
    )
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(mockPushSubscriptions().size).toBe(0)
  })

  it('이미 거절된 보호자에게는 휴대폰 설정을 안내한다', () => {
    renderCard('GUARDIAN', 'settings', { permission: 'denied' })
    expect(screen.getByRole('status')).toHaveTextContent(
      '알림이 꺼져 있어요. 휴대폰 설정에서 또리 알림을 켜 주세요.',
    )
  })

  it('iOS 브라우저면 홈 화면에 추가하라고 안내하고 버튼이 없다', () => {
    renderCard('CHILD', 'home', { support: 'ios-browser' })
    expect(screen.getByRole('status')).toHaveTextContent(
      '홈 화면에 추가하면 알림을 받을 수 있어요. 공유 버튼을 누르고 홈 화면에 추가를 골라요.',
    )
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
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

  it('등록이 500 이면 다시 해 보기로 다시 시도할 수 있다', async () => {
    server.use(...scenarios['push-error'])
    const { user } = renderCard('GUARDIAN', 'home')
    await user.click(screen.getByRole('button', { name: '알림 켜기' }))
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        '알림을 켜지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.',
      ),
    )
    server.resetHandlers()
    await user.click(screen.getByRole('button', { name: '다시 해 보기' }))
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('알림을 켰어요.'),
    )
    expect(mockPushSubscriptions().size).toBe(1)
  })

  it('홈은 granted 면 카드를 숨기고 아이의 unsupported 도 숨긴다', () => {
    const granted = renderCard('CHILD', 'home', { permission: 'granted' })
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
    granted.unmount()
    renderCard('CHILD', 'home', { support: 'unsupported' })
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })

  it('보호자는 unsupported 안내를 본다', () => {
    renderCard('GUARDIAN', 'home', { support: 'unsupported' })
    expect(
      screen.getByText(
        '이 브라우저에서는 알림을 받을 수 없어요. 크롬이나 사파리로 열어 주세요.',
      ),
    ).toBeVisible()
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
    act(() => {
      vi.advanceTimersByTime(DONE_HOLD_MS)
    })
    expect(region().parentElement?.parentElement).toHaveClass(
      'animate-collapse',
    )
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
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
