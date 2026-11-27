import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LINK_CODE_LIFETIME_MS } from '@/features/child-link/link-code'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { guardianToken } from '@/mocks/token'
import { setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'
import { SignupDonePage } from '@/pages/auth/SignupDonePage'

function renderDone() {
  setAccessToken(guardianToken())
  return renderWithProviders(
    [
      { path: '/signup/done', element: <SignupDonePage /> },
      { path: '/guardian', element: <h1>보호자 화면</h1> },
    ],
    { initialEntries: ['/signup/done'] },
  )
}

const sido = () => screen.getByRole('combobox', { name: '시도' })
const region = () => screen.getByRole('combobox', { name: '시군구' })

async function waitRegions() {
  // 지역 목록을 불러오면 시도 칸이 켜진다.
  await vi.waitFor(() => expect(sido()).toBeEnabled())
}

async function register(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
  sidoName: string,
  regionName?: string,
) {
  await waitRegions()
  await user.type(screen.getByRole('textbox', { name: '아이 이름' }), name)
  await user.selectOptions(sido(), sidoName)
  if (regionName) await user.selectOptions(region(), regionName)
  await user.click(screen.getByRole('button', { name: '연결 코드 만들기' }))
}

function codeGroup() {
  return screen.getByRole('group', { name: '아이 연결 코드' })
}

describe('SignupDonePage S-05', () => {
  it('가입 완료 카드와 아이 등록 칸, 홈으로 가기가 있다', async () => {
    renderDone()
    expect(
      screen.getByRole('heading', { level: 1, name: '가입 완료' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: '가입을 마쳤어요!' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('아이 이름과 사는 곳을 넣어 주세요'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('textbox', { name: '아이 이름' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('group', { name: '사는 곳' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      '지역 목록을 불러오는 중이에요.',
    )
    await waitRegions()
    // 시도를 고르기 전에는 시군구 칸이 없다.
    expect(
      screen.queryByRole('combobox', { name: '시군구' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: '연결 코드 만들기' }),
    ).toBeEnabled()
    expect(screen.getByRole('button', { name: '홈으로 가기' })).toBeEnabled()
  })

  it('시도를 고르면 그 시도의 시군구를 이름만 보여 준다', async () => {
    const user = userEvent.setup()
    renderDone()
    await waitRegions()
    await user.selectOptions(sido(), '대구광역시')
    const options = within(region())
      .getAllByRole('option')
      .map((option) => option.textContent)
    expect(options).toEqual(['시군구 고르기', '중구', '북구', '수성구'])
    // 세종은 시군구가 시도 하나뿐이라 시군구 칸을 두지 않는다.
    await user.selectOptions(sido(), '세종특별자치시')
    expect(
      screen.queryByRole('combobox', { name: '시군구' }),
    ).not.toBeInTheDocument()
  })

  it('아이를 등록하면 연결 코드 6자리와 남은 시간을 보여 준다', async () => {
    const user = userEvent.setup()
    const { queryClient } = renderDone()
    await register(user, '새아이', '대구광역시', '대구광역시 수성구')
    expect(await screen.findByText('0 1 2 3 4 5')).toBeInTheDocument()
    expect(within(codeGroup()).getByText('0 1 2 3 4 5')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: '아이 연결 코드' })).toHaveFocus()
    expect(
      screen.getByText('아이 폰에서 아래 코드를 넣으면 연결돼요'),
    ).toBeInTheDocument()
    expect(screen.getByRole('timer')).toHaveTextContent(/남은 시간 (10|9)분/)
    expect(
      screen.getByText(
        '10분 안에 아이 폰에 넣어 주세요. 한 번 쓰면 다시 쓸 수 없어요.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('textbox', { name: '아이 이름' }),
    ).not.toBeInTheDocument()
    // 코드는 저장소, URL, 캐시에 남지 않는다.
    expect(JSON.stringify(localStorage)).not.toContain('012345')
    expect(window.location.href).not.toContain('012345')
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0)
  })

  it('코드 복사를 누르면 연결 코드를 클립보드에 넣고 복사했다고 알린다', async () => {
    const user = userEvent.setup()
    renderDone()
    await register(user, '새아이', '대구광역시', '대구광역시 수성구')
    await screen.findByText('0 1 2 3 4 5')
    await user.click(screen.getByRole('button', { name: '코드 복사' }))
    expect(await navigator.clipboard.readText()).toBe('012345')
    expect(
      await screen.findByRole('button', { name: '복사했어요' }),
    ).toBeInTheDocument()
    expect(screen.getByText('연결 코드를 복사했어요.')).toHaveClass('sr-only')
    // 복사는 클립보드에만 쓰고 저장소에는 남기지 않는다.
    expect(JSON.stringify(localStorage)).not.toContain('012345')
  })

  it('복사하지 못하면 숫자를 보고 알려 달라고 안내한다', async () => {
    const user = userEvent.setup()
    renderDone()
    await register(user, '새아이', '대구광역시', '대구광역시 수성구')
    await screen.findByText('0 1 2 3 4 5')
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(
      new DOMException('denied', 'NotAllowedError'),
    )
    await user.click(screen.getByRole('button', { name: '코드 복사' }))
    expect(
      await screen.findByText(
        '복사하지 못했어요. 숫자를 보고 직접 알려 주세요.',
      ),
    ).not.toHaveClass('sr-only')
    expect(
      screen.getByRole('button', { name: '코드 복사' }),
    ).toBeInTheDocument()
  })

  it('이름과 지역이 비어 있으면 보내지 않고 오류를 보여 준 뒤 이름 칸으로 초점을 옮긴다', async () => {
    const user = userEvent.setup()
    renderDone()
    await waitRegions()
    await user.click(screen.getByRole('button', { name: '연결 코드 만들기' }))
    const name = screen.getByRole('textbox', { name: '아이 이름' })
    expect(name).toHaveAccessibleDescription('이름은 1~20자로 입력해 주세요.')
    expect(sido()).toHaveAccessibleDescription('시도를 골라 주세요.')
    expect(name).toHaveFocus()
  })

  it('시도만 고르면 시군구 칸에 오류를 붙이고 초점을 옮긴다', async () => {
    const user = userEvent.setup()
    renderDone()
    await register(user, '새아이', '서울특별시')
    expect(region()).toHaveAccessibleDescription('시군구를 골라 주세요.')
    expect(region()).toHaveAttribute('aria-invalid', 'true')
    expect(region()).toHaveFocus()
  })

  it('등록하지 못하면 폼 오류를 알린다', async () => {
    const user = userEvent.setup()
    renderDone()
    await waitRegions()
    server.use(...scenarios.error)
    await user.type(
      screen.getByRole('textbox', { name: '아이 이름' }),
      '새아이',
    )
    await user.selectOptions(sido(), '세종특별자치시')
    await user.click(screen.getByRole('button', { name: '연결 코드 만들기' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.',
    )
  })

  it.each([
    ['empty', '고를 수 있는 지역이 없어요. 잠시 뒤 다시 불러와 주세요.'],
    ['error', '지역 목록을 불러오지 못했어요.'],
  ] as const)(
    '지역 목록이 %s 이면 안내와 다시 불러오기를 보여 준다',
    async (name, text) => {
      server.use(...scenarios[name])
      renderDone()
      expect(await screen.findByText(text)).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: '다시 불러오기' }),
      ).toBeInTheDocument()
      expect(sido()).toBeDisabled()
    },
  )

  it('코드가 만료되면 감추고, 새 코드 받기로 다시 받는다', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    const user = userEvent.setup()
    renderDone()
    await register(user, '새아이', '세종특별자치시')
    expect(await screen.findByText('0 1 2 3 4 5')).toBeInTheDocument()

    act(() => vi.advanceTimersByTime(LINK_CODE_LIFETIME_MS))
    expect(screen.queryByText('0 1 2 3 4 5')).not.toBeInTheDocument()
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
    expect(
      screen.getByText('연결 코드가 만료됐어요. 새 코드를 받아 주세요.'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '새 코드 받기' }))
    expect(await screen.findByText('1 2 3 4 5 6')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(
      '새 연결 코드를 받았어요. 이전 코드는 이제 쓸 수 없어요.',
    )
    expect(screen.getByRole('timer')).toHaveTextContent('남은 시간 10분 00초')
  })

  it('홈으로 가기는 아이를 등록하기 전에도 보호자 홈으로 간다', async () => {
    const user = userEvent.setup()
    const { router } = renderDone()
    await user.click(screen.getByRole('button', { name: '홈으로 가기' }))
    expect(
      await screen.findByRole('heading', { name: '보호자 화면' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/guardian')
  })

  it('코드를 받은 뒤에도 홈으로 가기로 보호자 홈으로 간다', async () => {
    const user = userEvent.setup()
    const { router } = renderDone()
    await register(user, '새아이', '세종특별자치시')
    expect(await screen.findByText('0 1 2 3 4 5')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '홈으로 가기' }))
    expect(router.state.location.pathname).toBe('/guardian')
  })
})
