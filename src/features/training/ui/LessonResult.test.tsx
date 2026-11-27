import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LessonCompletion } from '@/entities/training/api'
import { LessonResult } from '@/features/training/ui/LessonResult'

const result: LessonCompletion = {
  lessonId: 2,
  alreadyCompleted: false,
  pointsEarned: 15,
  totalPoints: 30,
  level: 2,
  levelTitle: '꼬마 대원',
  leveledUp: true,
  nextLessonId: 3,
  newBadge: null,
}

function renderResult(completion: LessonCompletion = result) {
  const router = createMemoryRouter([
    {
      path: '/',
      element: (
        <LessonResult
          lessonId={2}
          title="밖으로 나갈 때"
          result={completion}
          wrongCount={0}
          backTo="/child/learn/sections/EARTHQUAKE"
        />
      ),
    },
  ])
  render(<RouterProvider router={router} />)
}

describe('LessonResult 연출', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    // 움직여도 되는 환경(prefers-reduced-motion: no-preference)
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({ matches: false, media: query })),
    )
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('연출이 끝나야 버튼이 나온다', () => {
    renderResult()
    expect(screen.getByRole('heading', { name: '레슨 완료!' })).toBeVisible()
    const skip = screen.getByRole('button', { name: '연출 건너뛰기' })
    skip.focus()
    expect(
      screen.queryByRole('link', { name: '다음 레슨 하기' }),
    ).not.toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(skip).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: '다음 레슨 하기' })).toHaveFocus()
  })

  it('화면을 누르면 바로 끝 상태로 건너뛴다', () => {
    renderResult()
    expect(screen.getByText('+0P')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('heading', { name: '레슨 완료!' }))

    expect(screen.getByText('+15P')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: '다음 레슨 하기' }),
    ).toBeInTheDocument()
  })

  it('키보드로 연출을 건너뛰면 다음 레슨 링크로 포커스를 옮긴다', async () => {
    vi.useRealTimers()
    const user = userEvent.setup()
    renderResult()

    await user.tab()
    expect(screen.getByRole('button', { name: '연출 건너뛰기' })).toHaveFocus()
    await user.keyboard('{Enter}')

    expect(screen.getByText('+15P')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '다음 레슨 하기' })).toHaveFocus()
  })

  it('레벨이 오르면 막대가 찬 뒤에 새 레벨로 바뀐다', () => {
    renderResult()
    expect(screen.getByText('LV.1 새싹 대원')).toBeInTheDocument()
    expect(screen.getByText('내 레벨')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(3500)
    })
    expect(screen.getByText('LV.2 꼬마 대원')).toBeInTheDocument()
    expect(screen.getByText('레벨이 올랐어요!')).toBeInTheDocument()
    expect(screen.getByText('다음 레벨까지 30P')).toBeInTheDocument()
  })

  it('레벨업 표시가 생략되어도 포인트가 경계를 넘으면 새 레벨의 잔여 포인트를 보여 준다', () => {
    renderResult({ ...result, leveledUp: undefined, totalPoints: 36 })
    expect(screen.getByText('LV.1 새싹 대원')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '연출 건너뛰기' }))
    expect(screen.getByText('LV.2 꼬마 대원')).toBeInTheDocument()
    expect(screen.getByText('6/30P')).toBeInTheDocument()
  })

  it('레벨 막대는 이번 레벨에서 모은 포인트를 보여 준다', () => {
    renderResult({
      ...result,
      pointsEarned: 15,
      totalPoints: 26,
      level: 1,
      levelTitle: '새싹 대원',
      leveledUp: false,
    })
    fireEvent.click(screen.getByRole('heading', { name: '레슨 완료!' }))

    expect(screen.getByText('LV.1 새싹 대원')).toBeInTheDocument()
    expect(screen.getByText('다음 레벨까지 4P')).toBeInTheDocument()
    expect(screen.getByText('26/30P')).toBeInTheDocument()
    const bar = screen.getByRole('progressbar', {
      name: '다음 레벨까지 모은 포인트',
    })
    expect(bar).toHaveAttribute('aria-valuenow', '26')
    expect(bar).toHaveAttribute('aria-valuetext', 'LV.1, 다음 레벨까지 4P')
  })

  it('움직임을 줄이는 설정이면 처음부터 새 레벨을 보여 준다', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({ matches: true, media: query })),
    )
    renderResult()
    expect(screen.getByText('+15P')).toBeInTheDocument()
    expect(screen.getByText('LV.2 꼬마 대원')).toBeInTheDocument()
    expect(screen.getByText('레벨이 올랐어요!')).toBeInTheDocument()
  })

  it('새 배지가 있으면 연출 뒤 축하 창을 띄우고, 닫으면 버튼이 나온다', () => {
    renderResult({
      ...result,
      newBadge: { id: 1, code: 'STRONG_TURTLE', name: '튼튼 거북이' },
    })
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(
      screen.getByRole('dialog', { name: '튼튼 거북이 배지를 받았어요!' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: '다음 레슨 하기' }),
    ).not.toBeInTheDocument()

    const close = screen.getByRole('button', { name: '좋아요' })
    expect(close).toHaveFocus()
    fireEvent.click(close)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: '다음 레슨 하기' })).toHaveFocus()
  })
})
