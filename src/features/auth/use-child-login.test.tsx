import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { GuestOnly } from '@/app/guards'
import { decodeAccessToken } from '@/entities/session'
import { useChildLogin } from '@/features/auth/use-child-login'
import { mockSeedLinkCode } from '@/mocks/db'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import {
  ACCESS_TOKEN_STORAGE_KEY,
  getAccessToken,
} from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

function ChildLoginHarness() {
  const { linkCode, setLinkCode, submit, isPending, fieldError, formError } =
    useChildLogin()
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <label>
        연결 코드
        <input value={linkCode} onChange={(e) => setLinkCode(e.target.value)} />
      </label>
      {fieldError ? <p>{fieldError}</p> : null}
      {formError ? <p role="alert">{formError}</p> : null}
      <button type="submit" disabled={isPending}>
        들어가기
      </button>
    </form>
  )
}

function renderChildLogin() {
  return renderWithProviders(
    [
      {
        element: <GuestOnly />,
        children: [{ path: '/login', element: <ChildLoginHarness /> }],
      },
      { path: '/child', element: <h1>아이 화면</h1> },
    ],
    { initialEntries: ['/login?role=child'] },
  )
}

async function enterCode(text: string) {
  const user = userEvent.setup()
  const input = screen.getByLabelText('연결 코드')
  await user.clear(input)
  await user.click(input)
  await user.paste(text)
  await user.click(screen.getByRole('button', { name: '들어가기' }))
}

describe('useChildLogin', () => {
  it('붙여 넣은 코드에서 숫자만 남겨 로그인하고 아이 화면으로 간다', async () => {
    const { router, queryClient } = renderChildLogin()
    await enterCode(
      `${mockSeedLinkCode.slice(0, 3)}-${mockSeedLinkCode.slice(3)}`,
    )
    expect(
      await screen.findByRole('heading', { name: '아이 화면' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/child')
    expect(decodeAccessToken(getAccessToken())?.role).toBe('CHILD')
    // 코드는 저장소와 캐시에 남지 않는다. 저장소에는 토큰만 있다.
    expect(Object.keys(localStorage)).toEqual([ACCESS_TOKEN_STORAGE_KEY])
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0)
  })

  it('6자리가 아니면 보내지 않고 코드 칸에 오류를 붙인다', async () => {
    renderChildLogin()
    await enterCode('123')
    expect(screen.getByText('숫자 6개를 모두 넣어 주세요.')).toBeInTheDocument()
  })

  it('틀리거나 이미 쓴 코드면 코드 칸을 비우고 새 코드를 받으라고 한다', async () => {
    renderChildLogin()
    await enterCode('999999')
    expect(
      await screen.findByText(
        '코드가 틀렸거나 시간이 지났어요. 어른에게 새 코드를 받아요.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('연결 코드')).toHaveValue('')
    expect(getAccessToken()).toBeNull()
  })

  it('서버에 닿지 못하면 코드는 두고 연결 오류를 보여 준다', async () => {
    server.use(...scenarios.offline)
    renderChildLogin()
    await enterCode(mockSeedLinkCode)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '인터넷이 안 돼요. 연결을 확인하고 다시 눌러 주세요.',
    )
    expect(screen.getByLabelText('연결 코드')).toHaveValue(mockSeedLinkCode)
  })
})
