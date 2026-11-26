import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Button, type ButtonColor } from '@/shared/ui/Button'

describe('Button', () => {
  it('글자를 이름으로 가진 버튼을 그리고, 누르면 onClick을 부른다', async () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>대피소 보기</Button>)
    await userEvent.click(screen.getByRole('button', { name: '대피소 보기' }))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('기본은 type="button"이라 form 안에서 저절로 제출하지 않는다', () => {
    render(<Button>확인</Button>)
    expect(screen.getByRole('button', { name: '확인' })).toHaveAttribute(
      'type',
      'button',
    )
  })

  it('type="submit"을 넘기면 제출 버튼이 된다', () => {
    render(<Button type="submit">가입하기</Button>)
    expect(screen.getByRole('button', { name: '가입하기' })).toHaveAttribute(
      'type',
      'submit',
    )
  })

  it('disabled면 눌러도 onClick을 부르지 않는다', async () => {
    const onClick = vi.fn()
    render(
      <Button disabled onClick={onClick}>
        다음
      </Button>,
    )
    const button = screen.getByRole('button', { name: '다음' })
    expect(button).toBeDisabled()
    await userEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it.each<[ButtonColor, string]>([
    ['green', 'bg-primary'],
    ['red', 'bg-danger'],
    ['yellow', 'bg-accent'],
    ['white', 'bg-surface'],
    ['pink', 'bg-guardian'],
    ['ink', 'bg-ink'],
  ])('색 %s 는 %s 토큰을 쓴다', (color, bg) => {
    render(<Button color={color}>버튼</Button>)
    expect(screen.getByRole('button', { name: '버튼' })).toHaveClass(bg)
  })

  it('빨강 버튼은 흰 글자를 쓴다', () => {
    render(<Button color="red">도와줘요</Button>)
    expect(screen.getByRole('button', { name: '도와줘요' })).toHaveClass(
      'text-surface',
    )
  })

  it('기본은 초록 L(64px)이고, S는 46px이다. 둘 다 44px 이상이다', () => {
    render(
      <>
        <Button>큰 버튼</Button>
        <Button size="S">작은 버튼</Button>
      </>,
    )
    const large = screen.getByRole('button', { name: '큰 버튼' })
    expect(large).toHaveClass('bg-primary', 'h-16', 'text-button')
    expect(screen.getByRole('button', { name: '작은 버튼' })).toHaveClass(
      'h-11.5',
      'text-card-title',
    )
  })

  it('icon을 넘기면 크기에 맞는 장식 아이콘을 글자 앞에 놓는다', () => {
    const { container } = render(
      <>
        <Button icon="phone">전화하기</Button>
        <Button icon="phone" size="S">
          작은 전화
        </Button>
      </>,
    )
    // 장식 아이콘이라 버튼 이름에는 글자만 들어간다
    expect(screen.getByRole('button', { name: '전화하기' })).toBeInTheDocument()
    const icons = container.querySelectorAll('[data-icon="phone"]')
    expect(icons).toHaveLength(2)
    expect(icons[0]).toHaveAttribute('aria-hidden', 'true')
    expect(icons[0]).toHaveStyle({ width: '26px', height: '26px' })
    expect(icons[1]).toHaveStyle({ width: '20px', height: '20px' })
  })

  it('검정(ink) 버튼은 흰 글자를 쓴다', () => {
    render(<Button color="ink">시작하기</Button>)
    expect(screen.getByRole('button', { name: '시작하기' })).toHaveClass(
      'text-surface',
    )
  })

  it('to를 넘기면 같은 모양의 링크로 그린다', () => {
    render(
      <MemoryRouter>
        <Button to="/signup" color="ink" icon="phone">
          시작하기
        </Button>
      </MemoryRouter>,
    )
    expect(screen.queryByRole('button')).toBeNull()
    const link = screen.getByRole('link', { name: '시작하기' })
    expect(link).toHaveAttribute('href', '/signup')
    expect(link).not.toHaveAttribute('type')
    expect(link).toHaveClass('bg-ink', 'text-surface', 'h-16', 'rounded-lg')
    expect(link.querySelector('[data-icon="phone"]')).not.toBeNull()
  })

  it('icon이 없으면 아이콘을 그리지 않는다', () => {
    const { container } = render(<Button>확인</Button>)
    expect(container.querySelector('[data-icon]')).toBeNull()
  })
})
