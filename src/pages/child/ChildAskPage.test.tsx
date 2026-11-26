import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { routes } from '@/app/routes'
import { server } from '@/mocks/node'
import { childToken } from '@/mocks/token'
import { clearAccessToken, setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

// /child 아래는 아이만 들어올 수 있어서(RequireRole) 테스트마다 아이 토큰을 넣는다.
beforeEach(() => setAccessToken(childToken()))
afterEach(() => clearAccessToken())

const ASK = '/api/children/me/questions'

describe('또또에게 묻기', () => {
  it('물어보면 내 질문과 또또의 답, 근거를 보여 준다', async () => {
    const user = userEvent.setup()
    renderWithProviders(routes, { initialEntries: ['/child/learn/ask'] })

    const send = screen.getByRole('button', { name: '물어보기' })
    expect(send).toBeDisabled()
    await user.type(
      screen.getByRole('textbox', { name: '또또에게 물어볼 말' }),
      '엘리베이터 타도 돼?',
    )
    await user.click(send)

    expect(screen.getByText('엘리베이터 타도 돼?')).toBeInTheDocument()
    expect(
      await screen.findByText(
        '지진이나 불이 나면 엘리베이터는 타지 않아요. 계단으로 나가요.',
        {},
        { timeout: 3000 },
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText('근거: 국민행동요령 지진, 국민행동요령 화재'),
    ).toBeInTheDocument()
  })

  it('답을 못 받으면 다시 물어보라고 알려 준다', async () => {
    server.use(
      http.post(ASK, () =>
        HttpResponse.json({ code: 'INTERNAL_ERROR' }, { status: 500 }),
      ),
    )
    const user = userEvent.setup()
    renderWithProviders(routes, { initialEntries: ['/child/learn/ask'] })

    await user.type(
      screen.getByRole('textbox', { name: '또또에게 물어볼 말' }),
      '불 나면 어떡해?',
    )
    await user.click(screen.getByRole('button', { name: '물어보기' }))

    expect(
      await screen.findByText(
        '지금은 대답하기 어려워요. 조금 뒤에 다시 물어봐요.',
      ),
    ).toBeInTheDocument()
  })
})
