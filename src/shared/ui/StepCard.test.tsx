import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { StepCard } from '@/shared/ui/StepCard'

describe('StepCard', () => {
  it('기본 상태는 노란 카드에 번호를 보여 주고, 눌리지 않은 버튼이다', () => {
    const { container } = render(
      <StepCard step={1}>책상 아래로 숨어요</StepCard>,
    )
    const card = screen.getByRole('button', { name: '책상 아래로 숨어요' })
    expect(card).toHaveAttribute('aria-pressed', 'false')
    expect(card).toHaveClass('bg-accent-soft')
    expect(container.querySelector('[data-step-circle]')).toHaveTextContent('1')
    expect(
      container.querySelector('[data-icon="check"]'),
    ).not.toBeInTheDocument()
  })

  it('누르면 완료가 되고 다시 누르면 기본으로 돌아간다', async () => {
    const { container } = render(<StepCard step={2}>머리를 감싸요</StepCard>)
    const card = screen.getByRole('button', { name: '머리를 감싸요' })

    await userEvent.click(card)
    expect(card).toHaveAttribute('aria-pressed', 'true')
    expect(card).toHaveClass('bg-primary-soft')
    expect(container.querySelector('[data-icon="check"]')).toBeInTheDocument()
    expect(screen.getByText('머리를 감싸요')).toHaveClass('line-through')

    await userEvent.click(card)
    expect(card).toHaveAttribute('aria-pressed', 'false')
    expect(card).toHaveClass('bg-accent-soft')
    expect(screen.getByText('머리를 감싸요')).not.toHaveClass('line-through')
  })

  it('defaultDone이면 완료 상태로 시작한다', () => {
    render(
      <StepCard step={1} defaultDone>
        밖으로 나가요
      </StepCard>,
    )
    expect(
      screen.getByRole('button', { name: '밖으로 나가요' }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  it('onDoneChange로 바뀐 값을 알려 준다', async () => {
    const onDoneChange = vi.fn()
    render(
      <StepCard step={1} onDoneChange={onDoneChange}>
        문을 열어요
      </StepCard>,
    )
    const card = screen.getByRole('button', { name: '문을 열어요' })
    await userEvent.click(card)
    await userEvent.click(card)
    expect(onDoneChange.mock.calls).toEqual([[true], [false]])
  })

  it('done을 넘기면 화면이 준 값만 따른다', async () => {
    const onDoneChange = vi.fn()
    render(
      <StepCard step={1} done={false} onDoneChange={onDoneChange}>
        계단으로 가요
      </StepCard>,
    )
    const card = screen.getByRole('button', { name: '계단으로 가요' })
    await userEvent.click(card)
    expect(onDoneChange).toHaveBeenCalledWith(true)
    expect(card).toHaveAttribute('aria-pressed', 'false')
  })

  it('화면이 상태를 관리해도 눌러서 켜고 끌 수 있다', async () => {
    function Controlled() {
      const [done, setDone] = useState(false)
      return (
        <StepCard step={3} done={done} onDoneChange={setDone}>
          넓은 곳으로 가요
        </StepCard>
      )
    }
    render(<Controlled />)
    const card = screen.getByRole('button', { name: '넓은 곳으로 가요' })
    await userEvent.click(card)
    expect(card).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(card)
    expect(card).toHaveAttribute('aria-pressed', 'false')
  })

  it('Space 키로도 완료를 바꿀 수 있다', async () => {
    render(<StepCard step={1}>손을 씻어요</StepCard>)
    const card = screen.getByRole('button', { name: '손을 씻어요' })
    card.focus()
    await userEvent.keyboard(' ')
    expect(card).toHaveAttribute('aria-pressed', 'true')
  })

  it('눌러서 완료로 바꿀 때만 체크가 튀어나온다', async () => {
    const { container, unmount } = render(
      <StepCard step={1} defaultDone>
        책상 아래로 숨어요
      </StepCard>,
    )
    // 처음부터 완료면 움직이지 않는다
    expect(container.querySelector('[data-icon="check"]')).not.toHaveClass(
      'animate-icon-pop',
    )
    unmount()

    const view = render(<StepCard step={2}>머리를 감싸요</StepCard>)
    await userEvent.click(screen.getByRole('button', { name: '머리를 감싸요' }))
    expect(view.container.querySelector('[data-icon="check"]')).toHaveClass(
      'animate-icon-pop',
      'motion-reduce:animate-none',
    )
  })
})
