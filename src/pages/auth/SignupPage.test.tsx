import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http } from 'msw'
import { describe, expect, it } from 'vitest'
import { GuestOnly } from '@/app/guards'
import { decodeAccessToken } from '@/entities/session'
import { mockGuardian } from '@/mocks/db'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { getAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'
import { SignupPage } from '@/pages/auth/SignupPage'

function renderSignup() {
  return renderWithProviders(
    [
      {
        element: <GuestOnly />,
        children: [
          { path: '/', element: <h1>시작</h1> },
          { path: '/login', element: <h1>로그인 화면</h1> },
          { path: '/signup', element: <SignupPage /> },
        ],
      },
      { path: '/signup/done', element: <h1>가입 완료 화면</h1> },
    ],
    { initialEntries: ['/signup'] },
  )
}

/** 지나간 가입 요청 수를 세고, 조금 늦게 기본 핸들러로 넘긴다. */
function countSignupRequests() {
  const counter = { count: 0 }
  server.use(
    http.post('/api/auth/guardian/signup', async () => {
      counter.count += 1
      await delay(50)
    }),
  )
  return counter
}

const field = {
  name: () => screen.getByRole('textbox', { name: '이름' }),
  loginId: () => screen.getByRole('textbox', { name: '아이디' }),
  password: () => screen.getByLabelText('비밀번호'),
  passwordConfirm: () => screen.getByLabelText('비밀번호 확인'),
}
const consent = (name: string) => screen.getByRole('checkbox', { name })
const TERMS = '[필수] 서비스 이용약관'
const PRIVACY = '[필수] 개인정보 수집, 이용'
const LOCATION = '[필수] 위치정보 이용 ("도와줘요"를 누를 때만)'

async function fill(
  user: ReturnType<typeof userEvent.setup>,
  values: {
    name?: string
    loginId?: string
    password?: string
    passwordConfirm?: string
  },
) {
  if (values.name) await user.type(field.name(), values.name)
  if (values.loginId) await user.type(field.loginId(), values.loginId)
  if (values.password) await user.type(field.password(), values.password)
  if (values.passwordConfirm) {
    await user.type(field.passwordConfirm(), values.passwordConfirm)
  }
}

const VALID = {
  name: '새보호',
  loginId: 'newguardian',
  password: 'password123',
  passwordConfirm: 'password123',
}

describe('SignupPage S-04', () => {
  it('제목, 입력칸, 동의, 가입하기, 로그인 링크가 있다', () => {
    renderSignup()
    expect(
      screen.getByRole('heading', { level: 1, name: '회원가입' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('보호자 계정을 먼저 만들고, 아이를 연결해요'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '뒤로 가기' }),
    ).toBeInTheDocument()
    expect(field.name()).toBeInTheDocument()
    expect(field.loginId()).toBeInTheDocument()
    expect(field.password()).toHaveAttribute('type', 'password')
    expect(field.password()).toHaveAttribute(
      'placeholder',
      '공백 없이 영문, 숫자, 기호 8~64자',
    )
    expect(field.passwordConfirm()).toHaveAttribute('type', 'password')
    // backend 에 없는 칸은 두지 않는다.
    expect(screen.queryByLabelText('이메일')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('휴대폰 번호')).not.toBeInTheDocument()

    expect(screen.getByRole('group', { name: '약관 동의' })).toBeInTheDocument()
    for (const name of ['전체 동의', TERMS, PRIVACY, LOCATION]) {
      expect(consent(name)).not.toBeChecked()
    }
    expect(screen.getByRole('button', { name: '가입하기' })).toBeEnabled()
    expect(screen.getByText('이미 계정이 있나요?')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '로그인' })).toHaveAttribute(
      'href',
      '/login',
    )
  })

  it('전체 동의는 세 개를 한 번에 켜고 끄고, 세 개가 다 켜지면 같이 켜진다', async () => {
    const user = userEvent.setup()
    renderSignup()
    await user.click(consent('전체 동의'))
    for (const name of [TERMS, PRIVACY, LOCATION]) {
      expect(consent(name)).toBeChecked()
    }
    await user.click(consent('전체 동의'))
    for (const name of [TERMS, PRIVACY, LOCATION]) {
      expect(consent(name)).not.toBeChecked()
    }
    await user.click(consent(TERMS))
    await user.click(consent(PRIVACY))
    expect(consent('전체 동의')).not.toBeChecked()
    await user.click(consent(LOCATION))
    expect(consent('전체 동의')).toBeChecked()
    await user.click(consent(PRIVACY))
    expect(consent('전체 동의')).not.toBeChecked()
  })

  it('필수 동의를 하나라도 안 하면 보내지 않고 안내한 뒤 그 칸으로 초점을 옮긴다', async () => {
    const counter = countSignupRequests()
    const user = userEvent.setup()
    const { router } = renderSignup()
    await fill(user, VALID)
    await user.click(consent(TERMS))
    await user.click(consent(LOCATION))
    await user.click(screen.getByRole('button', { name: '가입하기' }))
    expect(consent(PRIVACY)).toHaveAccessibleDescription(
      '필수 약관에 모두 동의해야 가입할 수 있어요.',
    )
    expect(consent(PRIVACY)).toHaveAttribute('aria-invalid', 'true')
    expect(consent(PRIVACY)).toHaveFocus()
    expect(counter.count).toBe(0)
    expect(router.state.location.pathname).toBe('/signup')
  })

  it('비밀번호 확인이 다르면 보내지 않고 확인 칸에 오류를 붙인다', async () => {
    const counter = countSignupRequests()
    const user = userEvent.setup()
    renderSignup()
    await fill(user, { ...VALID, passwordConfirm: 'password124' })
    await user.click(consent('전체 동의'))
    await user.click(screen.getByRole('button', { name: '가입하기' }))
    expect(field.passwordConfirm()).toHaveAccessibleDescription(
      '비밀번호가 서로 달라요. 다시 확인해 주세요.',
    )
    expect(field.passwordConfirm()).toHaveFocus()
    expect(counter.count).toBe(0)
  })

  it('비어 있으면 칸마다 오류를 보여 주고 화면 첫 칸(이름)으로 초점을 옮긴다', async () => {
    const user = userEvent.setup()
    renderSignup()
    await user.click(consent('전체 동의'))
    await user.click(screen.getByRole('button', { name: '가입하기' }))
    expect(field.name()).toHaveAccessibleDescription(
      '이름은 1~20자로 입력해 주세요.',
    )
    expect(field.loginId()).toHaveAccessibleDescription(
      '아이디는 영문 소문자와 숫자로 4~20자여야 해요.',
    )
    expect(field.password()).toHaveAttribute('aria-invalid', 'true')
    expect(field.name()).toHaveFocus()
  })

  it('가입하면 자동으로 로그인하고 가입 완료 화면으로 간다. 요청은 한 번만 간다', async () => {
    const counter = countSignupRequests()
    const user = userEvent.setup()
    const { router } = renderSignup()
    await fill(user, VALID)
    await user.click(consent('전체 동의'))
    const button = screen.getByRole('button', { name: '가입하기' })
    await user.click(button)
    expect(button).toBeDisabled()
    await user.click(button)
    expect(
      await screen.findByRole('heading', { name: '가입 완료 화면' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/signup/done')
    expect(decodeAccessToken(getAccessToken())?.role).toBe('GUARDIAN')
    expect(counter.count).toBe(1)
    // 비밀번호는 저장소에 남지 않는다.
    expect(JSON.stringify(localStorage)).not.toContain(VALID.password)
  })

  it('이미 쓰는 아이디면 아이디 칸에 오류를 붙이고 초점을 옮긴다', async () => {
    const user = userEvent.setup()
    const { router } = renderSignup()
    await fill(user, { ...VALID, loginId: mockGuardian.loginId })
    await user.click(consent('전체 동의'))
    await user.click(screen.getByRole('button', { name: '가입하기' }))
    expect(
      await screen.findByText('이미 사용 중인 아이디예요.'),
    ).toBeInTheDocument()
    expect(field.loginId()).toHaveAccessibleDescription(
      '이미 사용 중인 아이디예요.',
    )
    expect(field.loginId()).toHaveFocus()
    expect(router.state.location.pathname).toBe('/signup')
    expect(getAccessToken()).toBeNull()
  })

  it.each([
    ['error', '문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.'],
    ['offline', '인터넷 연결을 확인하고 다시 시도해 주세요.'],
  ] as const)('%s 이면 폼 오류를 알린다', async (name, text) => {
    server.use(...scenarios[name])
    const user = userEvent.setup()
    renderSignup()
    await fill(user, VALID)
    await user.click(consent('전체 동의'))
    await user.click(screen.getByRole('button', { name: '가입하기' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(text)
    expect(screen.getByRole('button', { name: '가입하기' })).toBeEnabled()
  })

  it('로그인 링크를 누르면 로그인 화면으로 간다', async () => {
    const user = userEvent.setup()
    const { router } = renderSignup()
    await user.click(screen.getByRole('link', { name: '로그인' }))
    expect(router.state.location.pathname).toBe('/login')
  })
})
