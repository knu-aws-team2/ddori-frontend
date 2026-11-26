import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http } from 'msw'
import { describe, expect, it } from 'vitest'
import { GuestOnly } from '@/app/guards'
import { decodeAccessToken } from '@/entities/session'
import { signedUpLoginState } from '@/features/auth/signed-up-state'
import { mockGuardian, mockSeedLinkCode } from '@/mocks/db'
import { server } from '@/mocks/node'
import { getAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'
import { LoginPage } from '@/pages/auth/LoginPage'

type Entry = string | { pathname: string; search?: string; state?: unknown }

function renderLogin(initialEntries: Entry[] = ['/login']) {
  return renderWithProviders(
    [
      {
        element: <GuestOnly />,
        children: [
          { path: '/', element: <h1>시작</h1> },
          { path: '/login', element: <LoginPage /> },
          { path: '/signup', element: <h1>회원가입 화면</h1> },
        ],
      },
      { path: '/guardian', element: <h1>보호자 화면</h1> },
      { path: '/child', element: <h1>아이 화면</h1> },
    ],
    // createMemoryRouter 는 문자열과 위치 객체를 모두 받는다.
    { initialEntries: initialEntries as string[] },
  )
}

function currentPath(router: ReturnType<typeof renderLogin>['router']) {
  const { pathname, search } = router.state.location
  return `${pathname}${search}`
}

const cell = (n: number) =>
  screen.getByRole('textbox', { name: `연결 코드 ${n}번째 자리` })

/** 지나간 요청 수를 세고, 조금 늦게 기본 핸들러로 넘긴다. */
function countRequests(path: string) {
  const counter = { count: 0 }
  server.use(
    http.post(path, async () => {
      counter.count += 1
      await delay(50)
    }),
  )
  return counter
}

describe('LoginPage S-02 보호자', () => {
  it('제목, 역할, 아이디, 비밀번호, 로그인 버튼, 회원가입 링크, 안내 띠가 있다', () => {
    renderLogin()
    expect(
      screen.getByRole('heading', { level: 1, name: '보호자 로그인' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: '다시 만나서 반가워요!' }),
    ).toBeInTheDocument()
    expect(screen.getByText('로그인하고 아이를 지켜봐요')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: '보호자' })).toBeChecked()
    expect(screen.getByRole('textbox', { name: '아이디' })).toBeInTheDocument()
    expect(screen.getByLabelText('비밀번호')).toHaveAttribute(
      'type',
      'password',
    )
    expect(screen.getByRole('button', { name: '로그인' })).toBeEnabled()
    expect(screen.getByRole('link', { name: '회원가입' })).toHaveAttribute(
      'href',
      '/signup',
    )
    expect(
      screen.getByText(
        '만 14세 미만 아동은 보호자 가입 후 아이 계정을 연결해요.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText('비밀번호 찾기')).not.toBeInTheDocument()
  })

  it('로그인하면 보호자 홈으로 간다', async () => {
    const user = userEvent.setup()
    const { router } = renderLogin()
    await user.type(
      screen.getByRole('textbox', { name: '아이디' }),
      mockGuardian.loginId,
    )
    await user.type(screen.getByLabelText('비밀번호'), mockGuardian.password)
    await user.click(screen.getByRole('button', { name: '로그인' }))
    expect(
      await screen.findByRole('heading', { name: '보호자 화면' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/guardian')
    expect(decodeAccessToken(getAccessToken())?.role).toBe('GUARDIAN')
  })

  it('비어 있으면 칸마다 오류를 보여 주고 첫 칸으로 초점을 옮긴다', async () => {
    const user = userEvent.setup()
    renderLogin()
    await user.click(screen.getByRole('button', { name: '로그인' }))
    const loginId = screen.getByRole('textbox', { name: '아이디' })
    expect(loginId).toHaveAccessibleDescription('아이디를 입력해 주세요.')
    expect(loginId).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('비밀번호')).toHaveAccessibleDescription(
      '비밀번호를 입력해 주세요.',
    )
    expect(loginId).toHaveFocus()
  })

  it('비밀번호가 틀리면 폼 오류를 알린다', async () => {
    const user = userEvent.setup()
    const { router } = renderLogin()
    await user.type(
      screen.getByRole('textbox', { name: '아이디' }),
      mockGuardian.loginId,
    )
    await user.type(screen.getByLabelText('비밀번호'), 'wrong-password')
    await user.click(screen.getByRole('button', { name: '로그인' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '아이디 또는 비밀번호가 맞지 않아요.',
    )
    expect(router.state.location.pathname).toBe('/login')
    expect(getAccessToken()).toBeNull()
  })

  it('보내는 동안에는 버튼을 막아 여러 번 눌러도 한 번만 보낸다', async () => {
    const counter = countRequests('/api/auth/guardian/login')
    const user = userEvent.setup()
    renderLogin()
    await user.type(
      screen.getByRole('textbox', { name: '아이디' }),
      mockGuardian.loginId,
    )
    await user.type(screen.getByLabelText('비밀번호'), mockGuardian.password)
    const button = screen.getByRole('button', { name: '로그인' })
    await user.click(button)
    expect(button).toBeDisabled()
    await user.click(button)
    await user.keyboard('{Enter}')
    expect(
      await screen.findByRole('heading', { name: '보호자 화면' }),
    ).toBeInTheDocument()
    expect(counter.count).toBe(1)
  })

  it('가입 뒤 자동 로그인을 못 해 넘어오면 아이디를 채워 둔다', () => {
    renderLogin([
      { pathname: '/login', state: signedUpLoginState('newguardian') },
    ])
    expect(screen.getByRole('textbox', { name: '아이디' })).toHaveValue(
      'newguardian',
    )
  })

  it('회원가입 링크를 누르면 가입 화면으로 간다', async () => {
    const user = userEvent.setup()
    const { router } = renderLogin()
    await user.click(screen.getByRole('link', { name: '회원가입' }))
    expect(router.state.location.pathname).toBe('/signup')
  })
})

describe('LoginPage S-03 아이', () => {
  it('제목, 역할, 연결 코드 6칸, 연결하기 버튼, 안내 띠가 있다', () => {
    renderLogin(['/login?role=child'])
    expect(
      screen.getByRole('heading', { level: 1, name: '아이 로그인' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: '다시 만나서 반가워요!' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('보호자에게 받은 코드로 연결해요'),
    ).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: '아이' })).toBeChecked()
    const group = screen.getByRole('group', { name: '연결 코드' })
    expect(group.querySelectorAll('input')).toHaveLength(6)
    expect(
      screen.getByText('보호자 앱 설정에서 받은 코드 6자리를 넣어요'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '연결하기' })).toBeEnabled()
    expect(
      screen.getByText(
        '만 14세 미만 아동은 보호자 가입 후 아이 계정을 연결해요.',
      ),
    ).toBeInTheDocument()
  })

  it('6자리를 다 넣으면 바로 연결하고 아이 화면으로 간다. 요청은 한 번만 간다', async () => {
    const counter = countRequests('/api/auth/child/login')
    const user = userEvent.setup()
    const { router } = renderLogin(['/login?role=child'])
    await user.click(cell(1))
    await user.keyboard(mockSeedLinkCode)
    // 보내는 동안 버튼을 눌러도 다시 보내지 않는다.
    await user.click(screen.getByRole('button', { name: '연결하기' }))
    expect(
      await screen.findByRole('heading', { name: '아이 화면' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/child')
    expect(decodeAccessToken(getAccessToken())?.role).toBe('CHILD')
    expect(counter.count).toBe(1)
  })

  it('다 넣지 않고 연결하기를 누르면 보내지 않고 빈 칸으로 초점을 옮긴다', async () => {
    const counter = countRequests('/api/auth/child/login')
    const user = userEvent.setup()
    renderLogin(['/login?role=child'])
    await user.click(cell(1))
    await user.keyboard('123')
    await user.click(screen.getByRole('button', { name: '연결하기' }))
    expect(
      await screen.findByText('숫자 6개를 모두 넣어 주세요.'),
    ).toBeInTheDocument()
    expect(cell(4)).toHaveFocus()
    expect(counter.count).toBe(0)
  })

  it('틀린 코드면 칸을 비우고 첫 칸으로 초점을 옮긴다', async () => {
    const user = userEvent.setup()
    const { router } = renderLogin(['/login?role=child'])
    await user.click(cell(1))
    await user.keyboard('999999')
    expect(
      await screen.findByText(
        '코드가 틀렸거나 시간이 지났어요. 어른에게 새 코드를 받아요.',
      ),
    ).toBeInTheDocument()
    for (let n = 1; n <= 6; n += 1) expect(cell(n)).toHaveValue('')
    expect(cell(1)).toHaveFocus()
    expect(router.state.location.pathname).toBe('/login')
    expect(getAccessToken()).toBeNull()

    // 비운 뒤 맞는 코드를 다시 넣으면 연결된다.
    await user.keyboard(mockSeedLinkCode)
    expect(
      await screen.findByRole('heading', { name: '아이 화면' }),
    ).toBeInTheDocument()
  })
})

describe('LoginPage 공통', () => {
  it('역할을 바꾸면 주소를 바꾸고(replace) 그 역할 화면을 보여 준다', async () => {
    const user = userEvent.setup()
    const { router } = renderLogin(['/', '/login'])
    await user.click(screen.getByRole('radio', { name: '아이' }))
    expect(currentPath(router)).toBe('/login?role=child')
    expect(
      screen.getByRole('heading', { level: 1, name: '아이 로그인' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '연결하기' })).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: '보호자' }))
    expect(currentPath(router)).toBe('/login')
    expect(
      screen.getByRole('heading', { level: 1, name: '보호자 로그인' }),
    ).toBeInTheDocument()

    // replace 로 바꿔서 기록이 쌓이지 않는다. 뒤로 가면 로그인 앞 화면이다.
    await user.click(screen.getByRole('button', { name: '뒤로 가기' }))
    expect(currentPath(router)).toBe('/')
  })

  it('뒤로 가기는 이전 화면으로 간다', async () => {
    const user = userEvent.setup()
    const { router } = renderLogin(['/signup', '/login?role=child'])
    await user.click(screen.getByRole('button', { name: '뒤로 가기' }))
    expect(currentPath(router)).toBe('/signup')
  })

  it('이전 화면이 없으면 뒤로 가기는 시작 화면으로 간다', async () => {
    const user = userEvent.setup()
    const { router } = renderLogin(['/login'])
    await user.click(screen.getByRole('button', { name: '뒤로 가기' }))
    expect(currentPath(router)).toBe('/')
    expect(screen.getByRole('heading', { name: '시작' })).toBeInTheDocument()
  })
})
