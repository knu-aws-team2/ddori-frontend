import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { formatRemaining } from '@/features/child-link/link-code'
import { messages } from '@/features/child-link/messages'
import { regionLabel } from '@/features/child-link/regions'
import { useLinkCode } from '@/features/child-link/use-link-code'
import { useRegionPicker } from '@/features/child-link/use-region-picker'
import {
  useRegisterChild,
  type RegisteredChild,
} from '@/features/child-link/use-register-child'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { guardianToken } from '@/mocks/token'
import { setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

// S-05 에서 세 훅을 함께 쓰는 가장 작은 화면. 실제 화면은 화면 이슈에서 만든다.
function LinkCodeHarness({ child }: { child: RegisteredChild }) {
  const { issued, remainingMs, expired, notice, error, reissue, isPending } =
    useLinkCode(child.id, child.issued)
  return (
    <section>
      <h2>{child.name} 등록했어요</h2>
      {issued ? (
        <>
          <p>연결 코드 {issued.code}</p>
          <p role="timer">남은 시간 {formatRemaining(remainingMs)}</p>
        </>
      ) : null}
      {expired ? <p>{messages.expired}</p> : null}
      {notice ? <p role="status">{notice}</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      <button onClick={() => void reissue()} disabled={isPending}>
        새 코드 받기
      </button>
    </section>
  )
}

function RegisterHarness() {
  const picker = useRegionPicker()
  const { submit, isPending, fieldErrors, formError } = useRegisterChild()
  const [name, setName] = useState('')
  const [registered, setRegistered] = useState<RegisteredChild | null>(null)

  if (registered) return <LinkCodeHarness child={registered} />
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault()
        const child = await submit({
          name,
          sido: picker.sido,
          regionName: picker.regionName,
        })
        if (child) setRegistered(child)
      }}
    >
      <label>
        아이 이름
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      {fieldErrors.name ? <p>{fieldErrors.name}</p> : null}
      <p>지역 목록 상태: {picker.status}</p>
      <label>
        시도
        <select
          value={picker.sido}
          onChange={(e) => picker.changeSido(e.target.value)}
        >
          <option value="">시도 고르기</option>
          {picker.sidoOptions.map((option) => (
            <option key={option.sido} value={option.sido}>
              {option.sido}
            </option>
          ))}
        </select>
      </label>
      {picker.showRegionSelect ? (
        <label>
          시군구
          <select
            value={picker.regionName}
            onChange={(e) => picker.setRegionName(e.target.value)}
          >
            <option value="">시군구 고르기</option>
            {picker.regionOptions.map((region) => (
              <option key={region} value={region}>
                {regionLabel(picker.sido, region)}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {fieldErrors.regionName ? (
        <p>
          {picker.regionErrorField}: {fieldErrors.regionName}
        </p>
      ) : null}
      {formError ? <p role="alert">{formError}</p> : null}
      <button type="submit" disabled={isPending}>
        등록하고 연결 코드 받기
      </button>
    </form>
  )
}

function renderRegister() {
  setAccessToken(guardianToken())
  return renderWithProviders(
    [{ path: '/signup/done', element: <RegisterHarness /> }],
    { initialEntries: ['/signup/done'] },
  )
}

async function register(name: string, sido: string, region?: string) {
  const user = userEvent.setup()
  expect(await screen.findByText('지역 목록 상태: ready')).toBeInTheDocument()
  await user.type(screen.getByLabelText('아이 이름'), name)
  await user.selectOptions(screen.getByLabelText('시도'), sido)
  if (region) {
    await user.selectOptions(screen.getByLabelText('시군구'), region)
  }
  await user.click(
    screen.getByRole('button', { name: '등록하고 연결 코드 받기' }),
  )
}

describe('아이 등록과 연결 코드', () => {
  it('등록하면 앞자리 0 을 지킨 연결 코드와 남은 시간을 보여 준다', async () => {
    const { queryClient } = renderRegister()
    await register('새아이', '대구광역시', '수성구')
    expect(
      await screen.findByRole('heading', { name: '새아이 등록했어요' }),
    ).toBeInTheDocument()
    expect(screen.getByText('연결 코드 012345')).toBeInTheDocument()
    expect(screen.getByRole('timer')).toHaveTextContent(/남은 시간 (10|9)분/)
    // 코드는 저장소와 캐시에 남지 않는다.
    expect(JSON.stringify(localStorage)).not.toContain('012345')
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0)
  })

  it('시군구가 시도 하나뿐인 세종은 시군구를 고르지 않고 등록한다', async () => {
    renderRegister()
    await register('세종아이', '세종특별자치시')
    expect(
      await screen.findByRole('heading', { name: '세종아이 등록했어요' }),
    ).toBeInTheDocument()
  })

  it('새 코드를 받으면 이전 코드를 감추고 새 코드를 보여 준다', async () => {
    renderRegister()
    await register('새아이', '서울특별시', '종로구')
    expect(await screen.findByText('연결 코드 012345')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '새 코드 받기' }))
    expect(await screen.findByText('연결 코드 123456')).toBeInTheDocument()
    expect(screen.queryByText('연결 코드 012345')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(messages.reissued)
  })

  it('이름과 지역을 고르지 않으면 보내지 않고 칸마다 오류를 보여 준다', async () => {
    renderRegister()
    expect(await screen.findByText('지역 목록 상태: ready')).toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', { name: '등록하고 연결 코드 받기' }),
    )
    expect(
      screen.getByText('이름은 1~20자로 입력해 주세요.'),
    ).toBeInTheDocument()
    expect(screen.getByText('sido: 시도를 골라 주세요.')).toBeInTheDocument()
  })

  it('시도만 고르면 시군구 칸에 오류를 붙인다', async () => {
    renderRegister()
    expect(await screen.findByText('지역 목록 상태: ready')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('아이 이름'), '새아이')
    await userEvent.selectOptions(screen.getByLabelText('시도'), '대구광역시')
    await userEvent.click(
      screen.getByRole('button', { name: '등록하고 연결 코드 받기' }),
    )
    expect(
      screen.getByText('regionName: 시군구를 골라 주세요.'),
    ).toBeInTheDocument()
  })

  it.each([
    ['empty', 'empty'],
    ['error', 'error'],
    ['offline', 'offline'],
  ] as const)(
    '%s 시나리오에서 지역 목록 상태는 %s 다',
    async (name, status) => {
      server.use(...scenarios[name])
      renderRegister()
      expect(
        await screen.findByText(`지역 목록 상태: ${status}`),
      ).toBeInTheDocument()
    },
  )

  it('없는 아이의 코드를 받으려 하면 CHILD_NOT_FOUND 안내를 보여 준다', async () => {
    setAccessToken(guardianToken())
    renderWithProviders(
      [
        {
          path: '/',
          element: (
            <LinkCodeHarness
              child={{
                id: 999,
                name: '없는아이',
                regionName: '서울특별시 종로구',
                issued: null,
              }}
            />
          ),
        },
      ],
      { initialEntries: ['/'] },
    )
    await userEvent.click(screen.getByRole('button', { name: '새 코드 받기' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      messages.childNotFound,
    )
  })

  it('유효 시간이 지나면 코드를 지우고 만료를 알린다', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    const now = Date.now()
    renderWithProviders(
      [
        {
          path: '/',
          element: (
            <LinkCodeHarness
              child={{
                id: 10,
                name: '김아이',
                regionName: '대구광역시 북구',
                issued: { code: '012345', deadline: now + 5_000 },
              }}
            />
          ),
        },
      ],
      { initialEntries: ['/'] },
    )
    expect(screen.getByRole('timer')).toHaveTextContent('남은 시간 0분 05초')
    act(() => vi.advanceTimersByTime(2_000))
    expect(screen.getByRole('timer')).toHaveTextContent('남은 시간 0분 03초')
    act(() => vi.advanceTimersByTime(3_000))
    expect(screen.queryByText('연결 코드 012345')).not.toBeInTheDocument()
    expect(screen.getByText(messages.expired)).toBeInTheDocument()
  })
})
