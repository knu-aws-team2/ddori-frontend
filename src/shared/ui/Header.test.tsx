import { render, screen } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { Header } from '@/shared/ui/Header'

// Header 오른쪽 설정 링크가 라우터를 써서 MemoryRouter 안에서 그린다.
function renderAt(ui: ReactElement, path = '/') {
  return render(<MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>)
}

describe('Header', () => {
  it('아이 Header는 이름과 레벨 배지를 보여 주고 초록 원을 쓴다', () => {
    const { container } = renderAt(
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
    const { container } = renderAt(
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
    const { container } = renderAt(<Header role="child" name="김민우" />)
    expect(screen.getByText('김민우')).toBeInTheDocument()
    expect(container.querySelector('.bg-info-soft')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: '설정' })).toBeInTheDocument()
  })

  it('아이와 보호자는 서로 다른 프로필 그림을 쓴다', () => {
    const { container: child } = renderAt(
      <Header role="child" name="김민우" badge="LV3 대원" />,
    )
    const { container: guardian } = renderAt(
      <Header role="guardian" name="이은혜" badge="김민우 보호자" />,
    )
    const childSrc = child.querySelector('img')?.getAttribute('src')
    const guardianSrc = guardian.querySelector('img')?.getAttribute('src')
    expect(childSrc).toBeTruthy()
    expect(guardianSrc).toBeTruthy()
    expect(childSrc).not.toBe(guardianSrc)
  })

  it('프로필 그림은 장식이라 스크린 리더에서 이미지로 읽지 않는다', () => {
    renderAt(<Header role="child" name="김민우" badge="LV3 대원" />)
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('가운데 칸에 children을 넣을 수 있다', () => {
    renderAt(
      <Header role="child" name="김민우" badge="LV3 대원">
        <span>오늘 맑음</span>
      </Header>,
    )
    expect(screen.getByText('오늘 맑음')).toBeInTheDocument()
  })

  it('종(알림) 버튼은 없다', () => {
    renderAt(<Header role="guardian" name="이은혜" badge="김민우 보호자" />)
    expect(
      screen.queryByRole('button', { name: '알림' }),
    ).not.toBeInTheDocument()
  })

  it.each([
    ['child', '/child/settings', 'bg-primary-soft', 'text-primary-strong'],
    [
      'guardian',
      '/guardian/settings',
      'bg-guardian-soft',
      'text-guardian-strong',
    ],
  ] as const)(
    '%s Header 는 오른쪽에 그 역할의 설정 링크를 늘 보여 준다',
    (role, href, bg, text) => {
      renderAt(<Header role={role} name="이름" badge="배지" />)
      const link = screen.getByRole('link', { name: '설정' })
      expect(link).toHaveAttribute('href', href)
      expect(link).toHaveClass(bg, text, 'size-11')
      expect(link).not.toHaveAttribute('aria-current')
    },
  )

  it('설정 화면에 있으면 설정 링크를 지금 화면으로 표시한다', () => {
    renderAt(
      <Header role="child" name="김민우" badge="LV3 대원" />,
      '/child/settings',
    )
    expect(screen.getByRole('link', { name: '설정' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it.each([' ', '\u00A0', ''])(
    '이름과 배지가 빈 글자(%j)면 글자 없는 배지 대신 회색 막대로 자리만 잡는다',
    (blank) => {
      const { container } = renderAt(
        <Header role="child" name={blank} badge={blank} />,
      )
      expect(container.querySelector('.bg-info-soft')).not.toBeInTheDocument()
      expect(container.querySelector('header p')).not.toBeInTheDocument()
      const name = container.querySelector('[data-placeholder="name"]')
      const badge = container.querySelector('[data-placeholder="badge"]')
      expect(name).toHaveClass('animate-pulse', 'motion-reduce:animate-none')
      expect(badge).toHaveClass('animate-pulse', 'motion-reduce:animate-none')
      expect(badge?.closest('[aria-hidden]')).toBeInTheDocument()
    },
  )

  it('badge에 요소를 넘기면 그대로 그리고, 생략하면 배지를 그리지 않는다', () => {
    const { rerender } = renderAt(
      <Header
        role="child"
        name="김민우"
        badge={<button type="button">LV.2 꼬마 대원</button>}
      />,
    )
    expect(
      screen.getByRole('button', { name: 'LV.2 꼬마 대원' }),
    ).toBeInTheDocument()

    rerender(
      <MemoryRouter>
        <Header role="child" name="김민우" />
      </MemoryRouter>,
    )
    expect(screen.queryByText('LV.2 꼬마 대원')).not.toBeInTheDocument()
  })
})
