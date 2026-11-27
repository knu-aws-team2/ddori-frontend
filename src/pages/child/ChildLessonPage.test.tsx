import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/routes'
import { server } from '@/mocks/node'
import { childToken } from '@/mocks/token'
import { clearAccessToken, setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

// 목데이터 기본 상태: 지진 1단계(1번)는 이미 끝냈고, 비와 물 1단계(4번)는 아직 안 했다.
const NEW_LESSON = 4
const NEW_INTRO = /비가 많이 올 때, 누르면 바로 시작해요/
const NEW_FIRST_QUESTION = '젖은 손으로 콘센트를 만지면 안 돼요.'
const DONE_LESSON = 1
const DONE_FIRST_QUESTION = '땅이 흔들리면 책상 밑으로 들어가요.'
const ANY_INTRO = /누르면 바로 시작해요/

// /child 아래는 아이만 들어올 수 있다. 기본 목데이터의 미응답 지진 알림이 있으면 학습이 잠겨서(K-07) 알림을 비운다.
beforeEach(() => {
  setAccessToken(childToken())
  server.use(http.get('/api/children/me/alerts', () => HttpResponse.json([])))
})
afterEach(() => clearAccessToken())

function openLesson(id: number) {
  return renderWithProviders(routes, {
    initialEntries: [`/child/learn/lessons/${id}`],
  })
}

/** 레슨이 그려진 바로 그때를 기다린다. 인트로는 잠시 뒤 스스로 걷혀서, 문제만 기다리면 인트로가 있었는지 놓친다. */
async function lessonShown(title: RegExp) {
  await screen.findByRole('heading', { level: 1, name: title })
}

describe('레슨 인트로와 이름표 (TRAIN-02, #153)', () => {
  it('아직 안 끝낸 레슨은 인트로를 먼저 보여 주고, 누르면 바로 문제가 나온다', async () => {
    const user = userEvent.setup()
    openLesson(NEW_LESSON)

    const intro = await screen.findByRole('button', { name: NEW_INTRO })
    // 인트로에는 시작 버튼이 따로 없다. 화면 전체가 하나의 버튼이다.
    expect(screen.queryByRole('button', { name: /시작하기/ })).toBeNull()
    expect(screen.queryByText(NEW_FIRST_QUESTION)).toBeNull()

    const back = screen.getByLabelText('그만하고 레슨 목록으로 돌아가기')
    expect(back.closest('[inert]')).toBeTruthy()
    await user.click(intro)
    expect(back.closest('[inert]')).toBeNull()

    expect(screen.getByText(NEW_FIRST_QUESTION)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: ANY_INTRO })).toBeNull()
  })

  it('인트로는 누르지 않아도 잠시 뒤 스스로 걷힌다', async () => {
    openLesson(NEW_LESSON)

    expect(
      await screen.findByRole('button', { name: NEW_INTRO }),
    ).toBeInTheDocument()
    expect(await screen.findByText(NEW_FIRST_QUESTION)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: ANY_INTRO })).toBeNull()
  })

  it('문제를 푸는 동안 이름표에 재난, 몇 번째 레슨, 레슨 이름이 보인다', async () => {
    const user = userEvent.setup()
    openLesson(NEW_LESSON)

    await user.click(await screen.findByRole('button', { name: NEW_INTRO }))

    // 재난 이름은 섹션 목록을 받은 뒤 붙는다
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: '비와 물 1번째 레슨 비가 많이 올 때',
      }),
    ).toBeVisible()
  })

  it('움직임 줄이기를 켜면 첫 화면부터 인트로 없이 문제를 풀 수 있다', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
    }))
    openLesson(NEW_LESSON)

    await screen.findByLabelText('그만하고 레슨 목록으로 돌아가기')
    expect(screen.queryByRole('button', { name: ANY_INTRO })).toBeNull()
    expect(screen.getByText(NEW_FIRST_QUESTION)).toBeVisible()
  })

  it('이미 끝낸 레슨을 다시 하면 인트로 없이 바로 문제가 나온다', async () => {
    openLesson(DONE_LESSON)

    await lessonShown(/집에서 흔들릴 때/)
    expect(screen.queryByRole('button', { name: ANY_INTRO })).toBeNull()
    expect(screen.getByText(DONE_FIRST_QUESTION)).toBeInTheDocument()
  })

  it('레슨을 끝낸 뒤 같은 레슨에 다시 들어오면 인트로가 또 나오지 않는다', async () => {
    const user = userEvent.setup()
    const { router } = openLesson(NEW_LESSON)
    await user.click(await screen.findByRole('button', { name: NEW_INTRO }))

    // 목데이터 비와 물 1단계의 정답 차례
    for (const answer of [
      'O, 맞아요',
      'X, 아니에요',
      '높은 곳으로 가요',
      '창문을 닫고 떨어져 있어요',
    ]) {
      await user.click(await screen.findByRole('button', { name: answer }))
      await user.click(await screen.findByRole('button', { name: '다음' }))
    }
    expect(
      await screen.findByRole('heading', { name: '레슨 완료!' }),
    ).toBeInTheDocument()

    // 학습 탭이 실제로 그려진 뒤에 다시 들어가야 레슨 화면이 새로 열린다
    await router.navigate('/child/learn')
    await screen.findByRole('list', { name: '재난별 훈련' })
    await router.navigate(`/child/learn/lessons/${NEW_LESSON}`)

    await lessonShown(/비가 많이 올 때/)
    expect(screen.queryByRole('button', { name: ANY_INTRO })).toBeNull()
    expect(screen.getByText(NEW_FIRST_QUESTION)).toBeInTheDocument()
  })
})
