import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { RoleSegmented, type Role } from '@/shared/ui/RoleSegmented'

function Controlled({ initial = 'child' }: { initial?: Role }) {
  const [role, setRole] = useState<Role>(initial)
  return <RoleSegmented value={role} onChange={setRole} />
}

describe('RoleSegmented', () => {
  it('역할 radiogroup 안에 아이와 보호자 radio가 있다', () => {
    render(<RoleSegmented value="child" onChange={() => {}} />)
    expect(screen.getByRole('radiogroup', { name: '역할' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: '아이' })).toBeChecked()
    expect(screen.getByRole('radio', { name: '보호자' })).not.toBeChecked()
  })

  it('선택된 칸은 역할 색(아이 초록, 보호자 분홍)을 쓴다', () => {
    const { container, rerender } = render(
      <RoleSegmented value="child" onChange={() => {}} />,
    )
    const thumb = () => container.querySelector('[data-role-thumb]')
    const firstThumb = thumb()
    expect(firstThumb).toHaveAttribute('data-role-thumb', 'child')
    expect(firstThumb).toHaveClass('bg-primary', 'translate-x-0')
    expect(screen.getByText('아이')).toHaveClass(
      'text-ink',
      'duration-250',
      'ease-snappy',
    )
    expect(screen.getByText('아이')).not.toHaveClass(
      'bg-primary',
      'bg-guardian',
    )
    expect(screen.getByText('보호자')).toHaveClass('text-ink-subtle')

    rerender(<RoleSegmented value="guardian" onChange={() => {}} />)
    expect(thumb()).toBe(firstThumb)
    expect(thumb()).toHaveAttribute('data-role-thumb', 'guardian')
    expect(thumb()).toHaveClass(
      'bg-guardian',
      'translate-x-[calc(100%+0.25rem)]',
    )
    expect(thumb()).not.toHaveClass('bg-primary', 'translate-x-0')
    expect(screen.getByText('보호자')).toHaveClass('text-ink')
    expect(screen.getByText('보호자')).not.toHaveClass(
      'bg-primary',
      'bg-guardian',
    )
    expect(screen.getByText('아이')).toHaveClass('text-ink-subtle')
  })

  it('선택 칸은 하나만 두고 옆으로 미끄러진다', () => {
    const { container } = render(
      <RoleSegmented value="child" onChange={() => {}} />,
    )
    const thumbs = container.querySelectorAll('[data-role-thumb]')
    expect(thumbs).toHaveLength(1)
    expect(thumbs[0]).toHaveAttribute('aria-hidden')
    expect(thumbs[0]).toHaveClass(
      'pointer-events-none',
      'transition-[translate,background-color]',
      'duration-250',
      'ease-snappy',
      'motion-reduce:transition-[background-color]',
    )
  })

  it('누르면 onChange로 고른 역할을 알려 준다', async () => {
    const onChange = vi.fn()
    render(<RoleSegmented value="child" onChange={onChange} />)
    await userEvent.click(screen.getByRole('radio', { name: '보호자' }))
    expect(onChange).toHaveBeenCalledWith('guardian')
  })

  it('방향키로 역할을 바꿀 수 있다', async () => {
    render(<Controlled />)
    await userEvent.click(screen.getByRole('radio', { name: '아이' }))
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByRole('radio', { name: '보호자' })).toBeChecked()
    expect(screen.getByRole('radio', { name: '아이' })).not.toBeChecked()
  })

  it('label로 묶음 이름을 바꿀 수 있다', () => {
    render(
      <RoleSegmented value="child" onChange={() => {}} label="누가 쓰나요" />,
    )
    expect(
      screen.getByRole('radiogroup', { name: '누가 쓰나요' }),
    ).toBeInTheDocument()
  })
})
