import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { GuestOnly } from '@/app/guards'
import { RootLayout } from '@/app/RootLayout'
import { decodeAccessToken } from '@/entities/session'
import { useGuardianLogin } from '@/features/auth/use-guardian-login'
import { mockGuardian } from '@/mocks/db'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { getAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

// 훅을 쓰는 가장 작은 화면. 실제 화면(S-02)은 화면 이슈에서 만든다.
function LoginHarness() {
  const { submit, isPending, fieldErrors, formError } = useGuardianLogin()
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void submit({ loginId, password })
      }}
    >
      <label>
        아이디
        <input value={loginId} onChange={(e) => setLoginId(e.target.value)} />
      </label>
      {fieldErrors.loginId ? <p>{fieldErrors.loginId}</p> : null}
      <label>
        비밀번호
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {fieldErrors.password ? <p>{fieldErrors.password}</p> : null}
      {formError ? <p role="alert">{formError}</p> : null}
      <button type="submit" disabled={isPending}>
        로그인
      </button>
    </form>
  )
}

function renderLogin() {
  return renderWithProviders(
    [
      {
        element: <GuestOnly />,
        children: [{ path: '/login', element: <LoginHarness /> }],
      },
      { path: '/guardian', element: <h1>보호자 화면</h1> },
    ],
    { initialEntries: ['/login'] },
  )
}

// 실제 앱처럼 RootLayout 아래에서 띄운다. 로그인 중 토큰이 바뀌어 캐시가 초기화되는 경로를 함께 본다.
function renderLoginUnderRoot() {
  return renderWithProviders(
    [
      {
        element: <RootLayout />,
        children: [
          {
            element: <GuestOnly />,
            children: [{ path: '/login', element: <LoginHarness /> }],
          },
          { path: '/guardian', element: <h1>보호자 화면</h1> },
        ],
      },
    ],
    { initialEntries: ['/login'] },
  )
}

async function fillAndSubmit(loginId: string, password: string) {
  const user = userEvent.setup()
  if (loginId) await user.type(screen.getByLabelText('아이디'), loginId)
  if (password) await user.type(screen.getByLabelText('비밀번호'), password)
  await user.click(screen.getByRole('button', { name: '로그인' }))
}

describe('useGuardianLogin', () => {
  it('로그인하면 보호자 토큰을 저장하고 보호자 홈으로 간다', async () => {
    const { router } = renderLogin()
    await fillAndSubmit(mockGuardian.loginId, mockGuardian.password)
    expect(
      await screen.findByRole('heading', { name: '보호자 화면' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/guardian')
    expect(decodeAccessToken(getAccessToken())?.role).toBe('GUARDIAN')
  })

  it('RootLayout 아래에서 로그인해 캐시가 초기화돼도 끝까지 마치고 보호자 홈으로 간다', async () => {
    const { router, queryClient } = renderLoginUnderRoot()
    queryClient.setQueryData(['guardian', 'me'], { name: '이전 사용자' })
    await fillAndSubmit(mockGuardian.loginId, mockGuardian.password)
    expect(
      await screen.findByRole('heading', { name: '보호자 화면' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/guardian')
    expect(decodeAccessToken(getAccessToken())?.role).toBe('GUARDIAN')
    expect(queryClient.getQueryData(['guardian', 'me'])).toBeUndefined()
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0)
  })

  it('아이디나 비밀번호가 틀리면 어느 쪽인지 알리지 않고 폼 오류를 보여 준다', async () => {
    const { queryClient } = renderLogin()
    await fillAndSubmit(mockGuardian.loginId, 'wrong-password')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '아이디 또는 비밀번호가 맞지 않아요.',
    )
    expect(getAccessToken()).toBeNull()
    // 보낸 값(비밀번호)이 mutation 캐시에 남지 않는다.
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0)
  })

  it('비어 있으면 보내지 않고 칸마다 오류를 보여 준다', async () => {
    renderLogin()
    await fillAndSubmit('', '')
    expect(screen.getByText('아이디를 입력해 주세요.')).toBeInTheDocument()
    expect(screen.getByText('비밀번호를 입력해 주세요.')).toBeInTheDocument()
  })

  it('서버에 닿지 못하면 연결 오류를 보여 준다', async () => {
    server.use(...scenarios.offline)
    renderLogin()
    await fillAndSubmit(mockGuardian.loginId, mockGuardian.password)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '인터넷 연결을 확인하고 다시 시도해 주세요.',
    )
  })

  it('서버 오류(500)는 잠시 뒤 다시 하라고 알린다', async () => {
    server.use(...scenarios.error)
    renderLogin()
    await fillAndSubmit(mockGuardian.loginId, mockGuardian.password)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.',
    )
  })
})
