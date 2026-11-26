import { useMutation, useQuery } from '@tanstack/react-query'
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { RootLayout } from '@/app/RootLayout'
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

function renderAt(path: string) {
  return renderWithProviders(
    [
      {
        element: <RootLayout />,
        children: [
          { path: '/child', element: <h1>아이 화면</h1> },
          { path: '/query', element: <QueryPage /> },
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
})
