import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ResponseButton } from '@/shared/ui/ResponseButton'

describe('ResponseButton', () => {
  it.each([
    ['ok', '괜찮아요!', 'bg-success-soft', 'text-success'],
    ['help', '도와줘요!', 'bg-danger-soft', 'text-danger-strong'],
  ] as const)(
    '%s 는 "%s" 버튼을 그리고 %s 배경을 쓴다',
    (kind, name, bg, text) => {
      render(<ResponseButton kind={kind} />)
      const button = screen.getByRole('button', { name })
      expect(button).toHaveClass(bg)
      expect(screen.getByText(name)).toHaveClass(text)
    },
  )

  it('누르면 onClick을 부르고, 기본은 type="button"이다', async () => {
    const onClick = vi.fn()
    render(<ResponseButton kind="help" onClick={onClick} />)
    const button = screen.getByRole('button', { name: '도와줘요!' })
    expect(button).toHaveAttribute('type', 'button')
    await userEvent.click(button)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('기본 상태는 눌리지 않았고 화살표를 보여 준다', () => {
    const { container } = render(<ResponseButton kind="ok" />)
    expect(
      screen.getByRole('button', { name: '괜찮아요!', pressed: false }),
    ).toBeInTheDocument()
    expect(container.querySelector('[data-icon="arrow-right"]')).not.toBeNull()
    expect(container.querySelector('[data-icon="check"]')).toBeNull()
  })

  it.each([
    ['ok', '괜찮아요!', 'bg-success-muted'],
    ['help', '도와줘요!', 'bg-danger-muted'],
  ] as const)(
    '%s 를 pressed로 두면 눌린 상태로 알리고, 배경이 진해지고 체크를 보여 준다',
    (kind, name, pressedBg) => {
      const { container } = render(<ResponseButton kind={kind} pressed />)
      const button = screen.getByRole('button', { name, pressed: true })
      expect(button).toHaveClass(pressedBg)
      expect(container.querySelector('[data-icon="check"]')).not.toBeNull()
      expect(container.querySelector('[data-icon="arrow-right"]')).toBeNull()
    },
  )

  it('disabled면 눌러도 onClick을 부르지 않는다', async () => {
    const onClick = vi.fn()
    render(<ResponseButton kind="ok" disabled onClick={onClick} />)
    const button = screen.getByRole('button', { name: '괜찮아요!' })
    expect(button).toBeDisabled()
    await userEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('119 전화하기는 tel:119 링크다', () => {
    render(<ResponseButton kind="call119" />)
    const link = screen.getByRole('link', { name: '119 전화하기' })
    expect(link).toHaveAttribute('href', 'tel:119')
    expect(link).toHaveClass('bg-danger-soft')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('아이콘 그림은 장식이라 이름에 섞이지 않는다', () => {
    const { container } = render(<ResponseButton kind="help" />)
    expect(container.querySelector('img')).toHaveAttribute('alt', '')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })
})
