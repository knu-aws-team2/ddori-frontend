import { onlineManager } from '@tanstack/react-query'
import { act, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/routes'
import { REDIRECTED_ALERT_STORAGE_KEY } from '@/entities/alert/redirected'
import { ALERT_LIST_REFETCH_MS } from '@/features/child-alerts/use-child-alerts'
import { putMockAlert, saveReplyFor, type MockAlert } from '@/mocks/alerts'
import { alertNotFound } from '@/mocks/handlers'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { childToken } from '@/mocks/token'
import { clearAccessToken, setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

const CHILD = { id: 10, regionName: '대구광역시 북구' }
const LIST = '/api/children/me/alerts'
const DETAIL = '/api/children/me/alerts/:alertId'

beforeEach(() => {
  setAccessToken(childToken())
})
afterEach(() => {
  onlineManager.setOnline(true)
  clearAccessToken()
})

/** 기본 목데이터의 응답 전 지진 알림(5번)에 응답해 둬서, 시작할 때는 새 알림이 없는 상태로 만든다. */
function startQuiet() {
  saveReplyFor(CHILD, 5, 'SAFE', null)
}

function newAlert(overrides: Partial<MockAlert> = {}): MockAlert {
  return {
    id: 9,
    regionName: '대구광역시 북구',
    disasterType: '호우',
    emergencyStep: '긴급재난',
    issuedAt: Date.now(),
    originalMessage: '[대구광역시] 호우경보 발효.',
    conversionStatus: 'DONE',
    converted: { easyMessage: '비가 아주 많이 와요.', terms: [] },
    pendingReadsLeft: null,
    ...overrides,
  }
}

const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

const pathOf = (router: { state: { location: { pathname: string } } }) =>
  router.state.location.pathname

describe('ChildLayout: 새 재난 알림이 오면 홈으로', () => {
  it.each([
    '/child/shelter',
    '/child/learn/ask',
    '/child/settings',
    '/child/learn',
    '/child/learn/lessons/2',
  ])(
    '%s 에서 응답 전 새 알림이 오면 10초 안에 홈으로 바꿔 보낸다',
    async (path) => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
      startQuiet()
      const { router } = renderWithProviders(routes, { initialEntries: [path] })
      await advance(1_000)
      expect(pathOf(router)).toBe(path)

      putMockAlert(newAlert())
      await advance(ALERT_LIST_REFETCH_MS)
      await waitFor(() => expect(pathOf(router)).toBe('/child'))
      // 뒤로 가기에 알림 전 화면이 남지 않는다.
      expect(router.state.historyAction).toBe('REPLACE')
    },
  )

  it('앱을 열었을 때 이미 있던 응답 전 알림도 한 번 홈으로 보낸다', async () => {
    const { router } = renderWithProviders(routes, {
      initialEntries: ['/child/shelter'],
    })
    await waitFor(() => expect(pathOf(router)).toBe('/child'))
    expect(localStorage.getItem(REDIRECTED_ALERT_STORAGE_KEY)).toBe('5')
  })

  it('홈으로 온 뒤 대피소 탭으로 가면 다시 끌려오지 않는다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    startQuiet()
    const { router } = renderWithProviders(routes, {
      initialEntries: ['/child/shelter'],
    })
    await advance(1_000)
    putMockAlert(newAlert())
    await advance(ALERT_LIST_REFETCH_MS)
    await waitFor(() => expect(pathOf(router)).toBe('/child'))

    await act(() => router.navigate('/child/shelter'))
    await advance(ALERT_LIST_REFETCH_MS * 3)
    expect(pathOf(router)).toBe('/child/shelter')
  })

  it('홈에 있을 때 받은 알림은 홈에서 본 것으로 치고, 대피소로 가도 보내지 않는다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    startQuiet()
    const { router } = renderWithProviders(routes, {
      initialEntries: ['/child'],
    })
    await advance(1_000)
    putMockAlert(newAlert())
    await advance(ALERT_LIST_REFETCH_MS)
    await waitFor(() =>
      expect(localStorage.getItem(REDIRECTED_ALERT_STORAGE_KEY)).toBe('9'),
    )

    await act(() => router.navigate('/child/shelter'))
    await advance(ALERT_LIST_REFETCH_MS * 3)
    expect(pathOf(router)).toBe('/child/shelter')
  })

  it.each(['SAFE', 'HELP'] as const)(
    '이미 %s 로 응답한 알림이면 보내지 않는다',
    async (status) => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
      startQuiet()
      const { router } = renderWithProviders(routes, {
        initialEntries: ['/child/shelter'],
      })
      await advance(1_000)
      putMockAlert(newAlert())
      saveReplyFor(CHILD, 9, status, null)
      await advance(ALERT_LIST_REFETCH_MS * 2)
      expect(pathOf(router)).toBe('/child/shelter')
    },
  )

  it('알림 상세가 없으면(404) 보내지 않는다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    server.use(http.get(DETAIL, () => alertNotFound()))
    const { router } = renderWithProviders(routes, {
      initialEntries: ['/child/shelter'],
    })
    await advance(ALERT_LIST_REFETCH_MS * 2)
    expect(pathOf(router)).toBe('/child/shelter')
  })

  it('보낸 기록이 있으면 새로고침하듯 다시 띄워도 보내지 않는다', async () => {
    const first = renderWithProviders(routes, {
      initialEntries: ['/child/shelter'],
    })
    await waitFor(() => expect(pathOf(first.router)).toBe('/child'))
    first.unmount()

    vi.useFakeTimers({ shouldAdvanceTime: true })
    const second = renderWithProviders(routes, {
      initialEntries: ['/child/shelter'],
    })
    await advance(ALERT_LIST_REFETCH_MS * 2)
    expect(pathOf(second.router)).toBe('/child/shelter')
  })

  it('오프라인이면 보내지 않는다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    onlineManager.setOnline(false)
    const { router } = renderWithProviders(routes, {
      initialEntries: ['/child/shelter'],
    })
    await advance(ALERT_LIST_REFETCH_MS * 2)
    expect(pathOf(router)).toBe('/child/shelter')
  })

  it('알림 목록이 오류면 보내지 않는다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    server.use(
      http.get(LIST, () =>
        HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 }),
      ),
    )
    const { router } = renderWithProviders(routes, {
      initialEntries: ['/child/shelter'],
    })
    await advance(ALERT_LIST_REFETCH_MS * 2)
    expect(pathOf(router)).toBe('/child/shelter')
  })

  it('개발용 ?locked=0 이면 새 알림이 있어도 보내지 않는다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const { router } = renderWithProviders(routes, {
      initialEntries: ['/child/shelter?locked=0'],
    })
    await advance(ALERT_LIST_REFETCH_MS * 2)
    expect(pathOf(router)).toBe('/child/shelter')
  })

  it('홈에서 30초 동안 알림 목록 요청은 4번 이하다(홈과 같은 조회를 함께 쓴다)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    startQuiet()
    let count = 0
    server.use(
      http.get(LIST, () => {
        count += 1
      }),
    )
    renderWithProviders(routes, { initialEntries: ['/child'] })
    await advance(30_000)
    expect(count).toBeGreaterThanOrEqual(3)
    expect(count).toBeLessThanOrEqual(4)
  })

  it('알림 상세가 500 이면 응답 여부를 몰라 대피소에서 홈으로 보낸다', async () => {
    server.use(
      http.get(DETAIL, () =>
        HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 }),
      ),
    )
    const { router } = renderWithProviders(routes, {
      initialEntries: ['/child/shelter'],
    })
    await waitFor(() => expect(pathOf(router)).toBe('/child'))
  })

  it('알림 목록이 끝나지 않으면(loading) 경로를 그대로 둔다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    server.use(...scenarios.loading)
    const { router } = renderWithProviders(routes, {
      initialEntries: ['/child/shelter'],
    })
    await advance(ALERT_LIST_REFETCH_MS * 2)
    expect(pathOf(router)).toBe('/child/shelter')
  })

  it('대피소에서 시작해 5초 뒤 홈 탭으로 옮겨도 30초 동안 알림 목록 요청은 4번 이하다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    startQuiet()
    let count = 0
    server.use(
      http.get(LIST, () => {
        count += 1
      }),
    )
    const { router } = renderWithProviders(routes, {
      initialEntries: ['/child/shelter'],
    })
    await advance(5_000)
    await act(() => router.navigate('/child'))
    await advance(30_000)
    expect(count).toBeLessThanOrEqual(4)
  })

  it('대피소에서 시작해 5초 뒤 학습 탭으로 옮겨도 30초 동안 알림 목록 요청은 4번 이하다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    startQuiet()
    let count = 0
    server.use(
      http.get(LIST, () => {
        count += 1
      }),
    )
    const { router } = renderWithProviders(routes, {
      initialEntries: ['/child/shelter'],
    })
    await advance(5_000)
    await act(() => router.navigate('/child/learn'))
    await advance(30_000)
    expect(count).toBeLessThanOrEqual(4)
  })

  describe('상세가 오프라인으로 멈춰 있을 때', () => {
    // 목록은 받았지만 그 직후 연결이 끊겨 상세를 못 불러오는 상태를 만든다.
    function goOfflineAfterList() {
      server.use(
        http.get(LIST, () => {
          onlineManager.setOnline(false)
          return undefined
        }),
      )
    }

    it('홈에서는 알림을 아직 못 봤으니 본 것으로 기록하지 않고, 연결되면 기록한다', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
      goOfflineAfterList()
      const { router } = renderWithProviders(routes, {
        initialEntries: ['/child'],
      })
      await advance(2_000)
      expect(pathOf(router)).toBe('/child')
      expect(localStorage.getItem(REDIRECTED_ALERT_STORAGE_KEY)).toBeNull()

      act(() => onlineManager.setOnline(true))
      await waitFor(() =>
        expect(localStorage.getItem(REDIRECTED_ALERT_STORAGE_KEY)).toBe('5'),
      )
    })

    it('다른 화면에서는 연결을 기다렸다가, 연결되면 홈으로 보낸다', async () => {
      // 홈도 연결 전에는 알림을 그리지 못하므로, 보내면서 기록하면 아이가 알림 화면을 한 번도 못 볼 수 있다.
      vi.useFakeTimers({ shouldAdvanceTime: true })
      goOfflineAfterList()
      const { router } = renderWithProviders(routes, {
        initialEntries: ['/child/shelter'],
      })
      await advance(2_000)
      expect(pathOf(router)).toBe('/child/shelter')
      expect(localStorage.getItem(REDIRECTED_ALERT_STORAGE_KEY)).toBeNull()

      act(() => onlineManager.setOnline(true))
      await waitFor(() => expect(pathOf(router)).toBe('/child'))
      expect(localStorage.getItem(REDIRECTED_ALERT_STORAGE_KEY)).toBe('5')
    })
  })
})

describe('ChildLayout: 알림 흐름 그림 미리 받기 (#146)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  // React 는 <img> 의 src 를 setAttribute 로 넣으므로, 이 setter 에는 new Image().src 로 넣은 값만 잡힌다.
  function spyImageSrc() {
    return vi.spyOn(HTMLImageElement.prototype, 'src', 'set')
  }

  const warmed = (spy: ReturnType<typeof spyImageSrc>) =>
    spy.mock.calls.map(([src]) => String(src))

  const ALERT_IMAGES = ['toto-evacuate', 'toto-cheer', 'siren', 'check']

  it.each(['/child', '/child/learn'])(
    '%s 에 들어오면 알림 화면 그림을 미리 받기 시작한다',
    async (path) => {
      startQuiet()
      const spy = spyImageSrc()
      renderWithProviders(routes, { initialEntries: [path] })

      await waitFor(() => {
        for (const name of ALERT_IMAGES) {
          expect(warmed(spy)).toContainEqual(expect.stringContaining(name))
        }
      })
    },
  )

  it('다시 그려져도 그림마다 한 번만 받는다', async () => {
    startQuiet()
    const spy = spyImageSrc()
    const { router } = renderWithProviders(routes, {
      initialEntries: ['/child'],
    })
    await waitFor(() =>
      expect(warmed(spy)).toContainEqual(
        expect.stringContaining('toto-evacuate'),
      ),
    )
    await act(() => router.navigate('/child/learn'))
    await act(() => router.navigate('/child/shelter'))

    const evacuate = warmed(spy).filter((src) => src.includes('toto-evacuate'))
    expect(evacuate).toHaveLength(1)
  })
})
