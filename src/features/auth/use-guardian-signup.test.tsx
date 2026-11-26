import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { useState } from 'react'
import { useLocation } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { GuestOnly, RequireRole } from '@/app/guards'
import { decodeAccessToken } from '@/entities/session'
import { readSignedUpLoginId } from '@/features/auth/signed-up-state'
import { useGuardianSignup } from '@/features/auth/use-guardian-signup'
import { mockGuardian } from '@/mocks/db'
import { server } from '@/mocks/node'
import { getAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

const NEW_LOGIN_ID = 'newguardian'
// 테스트 안에서만 쓰는 값이다. MSW 메모리 DB 에만 들어가고 테스트가 끝나면 지운다.
const NEW_PASSWORD = 'pw-' + 'x'.repeat(8)

function SignupHarness() {
  const { submit, isPending, fieldErrors, formError } = useGuardianSignup()
  const [values, setValues] = useState({ loginId: '', password: '', name: '' })
  const field = (key: keyof typeof values, label: string) => (
    <>
      <label>
        {label}
        <input
          value={values[key]}
          onChange={(e) => setValues({ ...values, [key]: e.target.value })}
        />
      </label>
      {fieldErrors[key] ? <p>{fieldErrors[key]}</p> : null}
    </>
  )
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void submit(values)
      }}
    >
      {field('loginId', '아이디')}
      {field('password', '비밀번호')}
      {field('name', '이름')}
      {formError ? <p role="alert">{formError}</p> : null}
      <button type="submit" disabled={isPending}>
        가입하기
      </button>
    </form>
  )
}

function LoginStub() {
  const location = useLocation()
  return (
    <>
      <h1>보호자 로그인</h1>
      <p>넘겨받은 아이디: {readSignedUpLoginId(location.state) ?? '없음'}</p>
    </>
  )
}

const guardianHomeRendered = vi.fn()

function GuardianHomeStub() {
  guardianHomeRendered()
  return <h1>보호자 화면</h1>
}

// 실제 경로처럼 /signup 은 GuestOnly, /signup/done 은 보호자만 들어온다.
function renderSignup() {
  return renderWithProviders(
    [
      {
        element: <GuestOnly />,
        children: [
          { path: '/signup', element: <SignupHarness /> },
          { path: '/login', element: <LoginStub /> },
        ],
      },
      {
        path: '/signup/done',
        element: <RequireRole role="GUARDIAN" />,
        children: [{ index: true, element: <h1>가입 완료</h1> }],
      },
      { path: '/guardian', element: <GuardianHomeStub /> },
    ],
    { initialEntries: ['/signup'] },
  )
}

async function fillAndSubmit(values: {
  loginId: string
  password: string
  name: string
}) {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('아이디'), values.loginId)
  await user.type(screen.getByLabelText('비밀번호'), values.password)
  await user.type(screen.getByLabelText('이름'), values.name)
  await user.click(screen.getByRole('button', { name: '가입하기' }))
}

describe('useGuardianSignup', () => {
  it('가입하면 같은 값으로 로그인하고 가입 완료 화면으로 간다', async () => {
    const { router, queryClient } = renderSignup()
    await fillAndSubmit({
      loginId: NEW_LOGIN_ID,
      password: NEW_PASSWORD,
      name: ' 새보호 ',
    })
    expect(
      await screen.findByRole('heading', { name: '가입 완료' }),
    ).toBeInTheDocument()
    // GuestOnly 가 보호자 홈으로 먼저 보내지 않는다(잠깐이라도 보호자 홈을 그리지 않는다).
    expect(router.state.location.pathname).toBe('/signup/done')
    expect(guardianHomeRendered).not.toHaveBeenCalled()
    expect(decodeAccessToken(getAccessToken())?.role).toBe('GUARDIAN')
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0)
  })

  it('이미 있는 아이디면 아이디 칸에 오류를 붙인다', async () => {
    renderSignup()
    await fillAndSubmit({
      loginId: mockGuardian.loginId,
      password: NEW_PASSWORD,
      name: '김보호',
    })
    expect(
      await screen.findByText('이미 사용 중인 아이디예요.'),
    ).toBeInTheDocument()
    expect(getAccessToken()).toBeNull()
  })

  it('입력 규칙에 맞지 않으면 보내지 않고 칸마다 오류를 보여 준다', async () => {
    renderSignup()
    await fillAndSubmit({ loginId: 'AB', password: 'short', name: ' ' })
    expect(
      screen.getByText('아이디는 영문 소문자와 숫자로 4~20자여야 해요.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        '비밀번호는 공백 없이 영문, 숫자, 기호로 8~64자여야 해요.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText('이름은 1~20자로 입력해 주세요.'),
    ).toBeInTheDocument()
  })

  it('서버가 준 필드 오류(INVALID_INPUT)를 그 칸에 붙인다', async () => {
    server.use(
      http.post('/api/auth/guardian/signup', () =>
        HttpResponse.json(
          {
            status: 400,
            code: 'INVALID_INPUT',
            errors: [{ field: 'name', message: '이름을 다시 확인해 주세요.' }],
          },
          { status: 400 },
        ),
      ),
    )
    renderSignup()
    await fillAndSubmit({
      loginId: NEW_LOGIN_ID,
      password: NEW_PASSWORD,
      name: '새보호',
    })
    expect(
      await screen.findByText('이름을 다시 확인해 주세요.'),
    ).toBeInTheDocument()
  })

  it('가입은 됐는데 로그인을 못 하면 아이디를 넘겨 로그인 화면으로 간다', async () => {
    server.use(
      http.post('/api/auth/guardian/login', () => HttpResponse.error()),
    )
    const { router } = renderSignup()
    await fillAndSubmit({
      loginId: NEW_LOGIN_ID,
      password: NEW_PASSWORD,
      name: '새보호',
    })
    expect(
      await screen.findByRole('heading', { name: '보호자 로그인' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(`넘겨받은 아이디: ${NEW_LOGIN_ID}`),
    ).toBeInTheDocument()
    // 아이디는 URL 이 아니라 history state 로 넘긴다.
    expect(router.state.location.search).toBe('')
    expect(getAccessToken()).toBeNull()
  })
})
