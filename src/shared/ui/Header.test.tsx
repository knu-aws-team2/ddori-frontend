import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Header } from '@/shared/ui/Header'

describe('Header', () => {
  it('아이 Header는 이름과 레벨 배지를 보여 주고 초록 원을 쓴다', () => {
    const { container } = render(
      <Header role="child" name="김민우" badge="LV3 대원" />,
    )
    expect(screen.getByRole('banner')).toHaveAttribute('data-role', 'child')
    expect(screen.getByText('김민우')).toBeInTheDocument()
    expect(screen.getByText('LV3 대원')).toBeInTheDocument()
    expect(container.querySelector('img')?.parentElement).toHaveClass(
      'bg-primary',
    )
  })

  it('보호자 Header는 이름과 관계 배지를 보여 주고 분홍 원을 쓴다', () => {
    const { container } = render(
      <Header role="guardian" name="이은혜" badge="김민우 보호자" />,
    )
    expect(screen.getByRole('banner')).toHaveAttribute('data-role', 'guardian')
    expect(screen.getByText('이은혜')).toBeInTheDocument()
    expect(screen.getByText('김민우 보호자')).toBeInTheDocument()
    expect(container.querySelector('img')?.parentElement).toHaveClass(
      'bg-guardian',
    )
  })

  it('badge를 넘기지 않으면 이름만 보여 주고 배지는 그리지 않는다', () => {
    const { container } = render(<Header role="child" name="김민우" />)
    expect(screen.getByText('김민우')).toBeInTheDocument()
    expect(container.querySelector('.bg-info-soft')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '알림' })).toBeInTheDocument()
  })

  it('아이와 보호자는 서로 다른 프로필 그림을 쓴다', () => {
    const { container: child } = render(
      <Header role="child" name="김민우" badge="LV3 대원" />,
    )
    const { container: guardian } = render(
      <Header role="guardian" name="이은혜" badge="김민우 보호자" />,
    )
    const childSrc = child.querySelector('img')?.getAttribute('src')
    const guardianSrc = guardian.querySelector('img')?.getAttribute('src')
    expect(childSrc).toBeTruthy()
    expect(guardianSrc).toBeTruthy()
    expect(childSrc).not.toBe(guardianSrc)
  })

  it('프로필 그림은 장식이라 스크린 리더에서 이미지로 읽지 않는다', () => {
    render(<Header role="child" name="김민우" badge="LV3 대원" />)
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('가운데 칸에 children을 넣을 수 있다', () => {
    render(
      <Header role="child" name="김민우" badge="LV3 대원">
        <span>오늘 맑음</span>
      </Header>,
    )
    expect(screen.getByText('오늘 맑음')).toBeInTheDocument()
  })

  it('알림 버튼은 항상 보이고, 누르면 onBellClick을 부른다', async () => {
    const onBellClick = vi.fn()
    render(
      <Header
        role="guardian"
        name="이은혜"
        badge="김민우 보호자"
        onBellClick={onBellClick}
      />,
    )
    const bell = screen.getByRole('button', { name: '알림' })
    expect(bell).toHaveAttribute('type', 'button')
    await userEvent.click(bell)
    expect(onBellClick).toHaveBeenCalledOnce()
  })

  it('onBellClick이 없어도 알림 버튼을 보여 준다', async () => {
    render(<Header role="child" name="김민우" badge="LV3 대원" />)
    const bell = screen.getByRole('button', { name: '알림' })
    await userEvent.click(bell)
    expect(bell).toBeInTheDocument()
  })
})
