import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { routes } from '@/app/routes'
import { decodeAccessToken } from '@/entities/session'
import { MOCK_ADMIN } from '@/mocks/admin'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { adminToken, guardianToken } from '@/mocks/token'
import {
  ACCESS_TOKEN_STORAGE_KEY,
  getAccessToken,
  setAccessToken,
} from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

function renderAdminLogin() {
  return renderWithProviders(routes, { initialEntries: ['/admin/login'] })
}

function holdAdminLoginResponse() {
  let requestStarted!: (request: Request) => void
  let sendResponse!: (response: Response) => void
  const request = new Promise<Request>((resolve) => {
    requestStarted = resolve
  })
  const response = new Promise<Response>((resolve) => {
    sendResponse = resolve
  })
  server.use(
    http.post('/api/auth/admin/login', ({ request }) => {
      requestStarted(request)
      return response
    }),
  )
  return {
    request,
    finish: () =>
      sendResponse(
        HttpResponse.json({ accessToken: adminToken(), expiresIn: 3600 }),
      ),
  }
}

async function submitAdminCredentials() {
  const user = userEvent.setup()
  await user.type(await screen.findByLabelText('아이디'), MOCK_ADMIN.loginId)
  await user.type(screen.getByLabelText('비밀번호'), MOCK_ADMIN.password)
  await user.click(screen.getByRole('button', { name: '로그인' }))
}

describe('AdminLoginPage (/admin/login)', () => {
  it('올바른 관리자 계정으로 로그인하면 ADMIN 토큰을 저장하고 /admin 으로 이동한다', async () => {
    const user = userEvent.setup()
    const { router } = renderAdminLogin()

    await user.type(await screen.findByLabelText('아이디'), MOCK_ADMIN.loginId)
    await user.type(screen.getByLabelText('비밀번호'), MOCK_ADMIN.password)
    await user.click(screen.getByRole('button', { name: '로그인' }))

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: '훈련 섹션과 레슨 목록',
      }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin')
    expect(decodeAccessToken(getAccessToken())?.role).toBe('ADMIN')
  })

  it('입력값이 비어 있으면 필드 오류를 보여 주고 첫 번째 칸으로 초점을 옮긴다', async () => {
    const user = userEvent.setup()
    renderAdminLogin()

    const submit = await screen.findByRole('button', { name: '로그인' })
    await user.click(submit)

    const idInput = screen.getByLabelText('아이디')
    expect(idInput).toHaveAttribute('aria-invalid', 'true')
    expect(idInput).toHaveFocus()
    expect(screen.getByText('아이디를 입력해 주세요.')).toBeInTheDocument()
    expect(screen.getByText('비밀번호를 입력해 주세요.')).toBeInTheDocument()
  })

  it('아이디나 비밀번호가 틀리면 오류 알림을 보여 주고 토큰을 저장하지 않는다', async () => {
    const user = userEvent.setup()
    renderAdminLogin()

    await user.type(await screen.findByLabelText('아이디'), 'admin')
    await user.type(screen.getByLabelText('비밀번호'), 'wrongpassword')
    await user.click(screen.getByRole('button', { name: '로그인' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '아이디 또는 비밀번호가 맞지 않아요.',
    )
    expect(getAccessToken()).toBeNull()
  })

  it('응답 전에 뒤로 가면 관리자 로그인 요청을 취소하고 보호자 세션을 유지한다', async () => {
    const initialToken = guardianToken()
    setAccessToken(initialToken)
    const pending = holdAdminLoginResponse()
    const { router } = renderWithProviders(routes, {
      initialEntries: ['/guardian', '/admin/login'],
    })

    await submitAdminCredentials()
    const request = await pending.request
    try {
      await act(async () => {
        await router.navigate(-1)
      })
      expect(request.signal.aborted).toBe(true)
    } finally {
      pending.finish()
    }

    expect(router.state.location.pathname).toBe('/guardian')
    expect(getAccessToken()).toBe(initialToken)
  })

  it('다른 탭에서 세션이 바뀌면 관리자 로그인을 취소하고 새 세션을 유지한다', async () => {
    const initialToken = guardianToken()
    setAccessToken(initialToken)
    const pending = holdAdminLoginResponse()
    const { router } = renderAdminLogin()
    await submitAdminCredentials()
    const request = await pending.request
    const nextToken = guardianToken(2)

    try {
      act(() => {
        window.localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, nextToken)
        window.dispatchEvent(
          new StorageEvent('storage', {
            key: ACCESS_TOKEN_STORAGE_KEY,
            oldValue: initialToken,
            newValue: nextToken,
          }),
        )
      })
      expect(request.signal.aborted).toBe(true)
      await waitFor(() =>
        expect(screen.getByRole('button', { name: '로그인' })).toBeEnabled(),
      )
    } finally {
      pending.finish()
    }

    expect(router.state.location.pathname).toBe('/admin/login')
    expect(getAccessToken()).toBe(nextToken)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('관리자 로그인 응답의 역할이 ADMIN이 아니면 기존 세션을 유지한다', async () => {
    const initialToken = guardianToken()
    setAccessToken(initialToken)
    server.use(
      http.post('/api/auth/admin/login', () =>
        HttpResponse.json({ accessToken: guardianToken(2), expiresIn: 3600 }),
      ),
    )
    const { router } = renderAdminLogin()

    await submitAdminCredentials()

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin/login')
    expect(getAccessToken()).toBe(initialToken)
  })

  it('오프라인이면 네트워크 오류 안내를 보여 준다', async () => {
    server.use(...scenarios.offline)
    const user = userEvent.setup()
    renderAdminLogin()

    await user.type(await screen.findByLabelText('아이디'), MOCK_ADMIN.loginId)
    await user.type(screen.getByLabelText('비밀번호'), MOCK_ADMIN.password)
    await user.click(screen.getByRole('button', { name: '로그인' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '인터넷 연결을 확인하고 다시 시도해 주세요.',
    )
  })

  it('이미 관리자로 로그인한 상태면 /admin 으로 바로 보낸다', async () => {
    setAccessToken(adminToken())
    const { router } = renderAdminLogin()

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: '훈련 섹션과 레슨 목록',
      }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin')
  })

  it('보호자 계정으로 로그인된 상태에서 접속하면 전환 안내를 보여 주고 관리자로 로그인할 수 있다', async () => {
    setAccessToken(guardianToken())
    const user = userEvent.setup()
    renderAdminLogin()

    expect(await screen.findByRole('status')).toHaveTextContent(
      '현재 보호자 계정으로 로그인되어 있어요.',
    )

    await user.type(screen.getByLabelText('아이디'), MOCK_ADMIN.loginId)
    await user.type(screen.getByLabelText('비밀번호'), MOCK_ADMIN.password)
    await user.click(screen.getByRole('button', { name: '로그인' }))

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: '훈련 섹션과 레슨 목록',
      }),
    ).toBeInTheDocument()
    expect(decodeAccessToken(getAccessToken())?.role).toBe('ADMIN')
  })
})
