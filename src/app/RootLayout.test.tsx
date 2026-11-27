import { useMutation, useQuery } from '@tanstack/react-query'
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { RootLayout } from '@/app/RootLayout'
import {
  getRedirectedAlert,
  markAlertRedirected,
} from '@/entities/alert/redirected'
import { server } from '@/mocks/node'
import { childToken, guardianToken } from '@/mocks/token'
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from '@/shared/api/access-token'
import { ApiError, ErrorCode } from '@/shared/api/api-error'
import { reportApiError } from '@/shared/api/api-error-events'
import { renderWithProviders } from '@/shared/test/render-with-providers'

async function forbidden(): Promise<never> {
  throw new ApiError({
    kind: 'problem',
    status: 403,
    code: ErrorCode.FORBIDDEN,
  })
}

function QueryPage() {
  useQuery({ queryKey: ['forbidden'], queryFn: forbidden })
  return <h1>조회 화면</h1>
}

function MutationPage() {
  const save = useMutation({ mutationFn: forbidden })
  return <button onClick={() => save.mutate()}>저장</button>
}

// 토큰 주인의 이름을 돌려주는 조회. 보호자마다 다른 값을 받는다.
function MePage({ names }: { names: Map<string, string> }) {
  const me = useQuery({
    queryKey: ['guardian', 'me'],
    queryFn: async () => ({ name: names.get(getAccessToken() ?? '') }),
  })
  return <h1>{me.data ? me.data.name : '불러오는 중'}</h1>
}

function renderAt(path: string, names = new Map<string, string>()) {
  return renderWithProviders(
    [
      {
        element: <RootLayout />,
        children: [
          { path: '/child', element: <h1>아이 화면</h1> },
          { path: '/query', element: <QueryPage /> },
          { path: '/me', element: <MePage names={names} /> },
          { path: '/mutation', element: <MutationPage /> },
          { path: '/query-free', element: <h1>빈 화면</h1> },
        ],
      },
    ],
    { initialEntries: [path] },
  )
}

describe('RootLayout', () => {
  it('조회가 FORBIDDEN 이면 토큰은 두고 내 역할 화면으로 간다', async () => {
    const token = childToken()
    setAccessToken(token)
    renderAt('/query')
    expect(
      await screen.findByRole('heading', { name: '아이 화면' }),
    ).toBeInTheDocument()
    expect(getAccessToken()).toBe(token)
  })

  it('변경이 FORBIDDEN 이면 토큰은 두고 내 역할 화면으로 간다', async () => {
    const token = childToken()
    setAccessToken(token)
    renderAt('/mutation')
    await userEvent.click(screen.getByRole('button', { name: '저장' }))
    expect(
      await screen.findByRole('heading', { name: '아이 화면' }),
    ).toBeInTheDocument()
    expect(getAccessToken()).toBe(token)
  })

  it('Query 밖 요청(실시간 스트림)이 알린 FORBIDDEN 도 내 역할 화면으로 보낸다', async () => {
    const token = childToken()
    setAccessToken(token)
    renderAt('/query-free')
    await screen.findByRole('heading', { name: '빈 화면' })
    act(() =>
      reportApiError(
        new ApiError({
          kind: 'problem',
          status: 403,
          code: ErrorCode.FORBIDDEN,
        }),
      ),
    )
    expect(
      await screen.findByRole('heading', { name: '아이 화면' }),
    ).toBeInTheDocument()
    expect(getAccessToken()).toBe(token)
  })

  it.each([
    ['다른 사용자로 로그인', () => setAccessToken(guardianToken(2))],
    ['로그아웃, 401', () => clearAccessToken()],
  ])('토큰이 바뀌면(%s) 서버 상태 캐시를 비운다', (_, change) => {
    setAccessToken(guardianToken(1))
    const { queryClient } = renderAt('/child')
    queryClient.setQueryData(['guardian', 'me'], { name: '김보호' })
    act(() => change())
    expect(queryClient.getQueryData(['guardian', 'me'])).toBeUndefined()
  })

  it('토큰이 바뀌면 홈으로 보낸 알림 기록도 비운다', () => {
    setAccessToken(childToken(10))
    renderAt('/child')
    markAlertRedirected(5)
    act(() => setAccessToken(childToken(11)))
    expect(getRedirectedAlert()).toBeNull()
  })

  it('열려 있는 조회는 토큰이 다른 사용자로 바뀌면 새 토큰으로 다시 불러온다', async () => {
    const first = guardianToken(1)
    const second = guardianToken(2)
    const names = new Map([
      [first, '보호자 1'],
      [second, '보호자 2'],
    ])
    setAccessToken(first)
    renderAt('/me', names)
    expect(
      await screen.findByRole('heading', { name: '보호자 1' }),
    ).toBeInTheDocument()
    act(() => setAccessToken(second))
    expect(
      await screen.findByRole('heading', { name: '보호자 2' }),
    ).toBeInTheDocument()
  })

  it('로그아웃으로 토큰이 사라지면 열려 있는 조회를 다시 부르지 않고 캐시를 지운다', async () => {
    let calls = 0
    server.use(
      http.get('/api/guardians/me', () => {
        calls += 1
        return HttpResponse.json({ name: '보호자 1' })
      }),
    )
    function ApiPage() {
      const me = useQuery({
        queryKey: ['guardian', 'me'],
        queryFn: async () => {
          const response = await fetch('/api/guardians/me')
          return (await response.json()) as { name: string }
        },
      })
      return <h1>{me.data ? me.data.name : '불러오는 중'}</h1>
    }
    setAccessToken(guardianToken(1))
    const { queryClient } = renderWithProviders(
      [
        {
          element: <RootLayout />,
          children: [{ path: '/', element: <ApiPage /> }],
        },
      ],
      { initialEntries: ['/'] },
    )
    expect(
      await screen.findByRole('heading', { name: '보호자 1' }),
    ).toBeInTheDocument()
    expect(calls).toBe(1)
    act(() => clearAccessToken())
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(calls).toBe(1)
    expect(queryClient.getQueryData(['guardian', 'me'])).toBeUndefined()
  })
})
