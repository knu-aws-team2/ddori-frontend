import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Bubble } from '@/shared/ui/Bubble'

describe('Bubble', () => {
  it('또또 그림 옆 연두 말풍선에 글을 보여 준다', () => {
    render(<Bubble>궁금한 걸 물어봐!</Bubble>)
    expect(screen.getByRole('img', { name: '또또' })).toBeInTheDocument()
    const text = screen.getByText('궁금한 걸 물어봐!')
    expect(text.parentElement).toHaveClass('bg-primary-soft')
  })

  it('footer가 있으면 말풍선 아래에 덧붙인다', () => {
    render(
      <Bubble footer={<span>근거: 국민행동요령</span>}>
        엘리베이터는 타지 않아요.
      </Bubble>,
    )
    expect(screen.getByText('근거: 국민행동요령')).toBeInTheDocument()
  })

  it('bodyClassName 은 말풍선 몸통에만 붙고 또또 그림에는 붙지 않는다', () => {
    render(<Bubble bodyClassName="origin-bottom-left">안녕!</Bubble>)
    expect(screen.getByText('안녕!').parentElement).toHaveClass(
      'bg-primary-soft',
      'origin-bottom-left',
    )
    expect(screen.getByRole('img', { name: '또또' })).not.toHaveClass(
      'origin-bottom-left',
    )
  })

  it('bodyKey 가 바뀌면 또또 그림은 유지하고 말풍선 몸통만 다시 마운트한다', () => {
    const { rerender } = render(<Bubble bodyKey="first">생각 중</Bubble>)
    const toto = screen.getByRole('img', { name: '또또' })
    const firstBody = screen.getByText('생각 중').parentElement

    rerender(<Bubble bodyKey="second">답이에요!</Bubble>)
    expect(screen.getByRole('img', { name: '또또' })).toBe(toto)
    expect(screen.getByText('답이에요!').parentElement).not.toBe(firstBody)
  })
})
