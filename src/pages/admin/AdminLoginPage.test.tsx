import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { routes } from '@/app/routes'
import { decodeAccessToken } from '@/entities/session'
import { MOCK_ADMIN } from '@/mocks/admin'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { adminToken, guardianToken } from '@/mocks/token'
import { getAccessToken, setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

function renderAdminLogin() {
  return renderWithProviders(routes, { initialEntries: ['/admin/login'] })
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
