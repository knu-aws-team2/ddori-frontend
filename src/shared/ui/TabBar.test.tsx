import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import { TabBar, type TabBarRole } from '@/shared/ui/TabBar'

function LocationProbe() {
  return <p data-testid="location">{useLocation().pathname}</p>
}

function renderTabBar(role: TabBarRole, path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <TabBar role={role} />
      <Routes>
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('TabBar', () => {
  it.each([
    [
      'child',
      '아이 메뉴',
      [
        ['학습', '/child/learn'],
        ['홈', '/child'],
        ['대피소', '/child/shelter'],
      ],
    ],
    [
      'guardian',
      '보호자 메뉴',
      [
        ['기록', '/guardian/history'],
        ['홈', '/guardian'],
        ['대피소', '/guardian/shelter'],
      ],
    ],
  ] as const)(
    '%s 탭바는 Figma 순서대로 세 탭과 경로를 가진다',
    (role, navName, expected) => {
      renderTabBar(role, `/${role}`)
      const nav = screen.getByRole('navigation', { name: navName })
      const links = within(nav).getAllByRole('link')
      expect(links.map((link) => link.textContent)).toEqual(
        expected.map(([name]) => name),
      )
      for (const [name, href] of expected) {
        expect(within(nav).getByRole('link', { name })).toHaveAttribute(
          'href',
          href,
        )
      }
    },
  )

  it.each([
    ['child', '/child', '홈'],
    ['child', '/child/learn', '학습'],
    ['child', '/child/shelter', '대피소'],
    ['guardian', '/guardian', '홈'],
    ['guardian', '/guardian/history', '기록'],
    ['guardian', '/guardian/shelter', '대피소'],
  ] as const)(
    '%s 탭바는 %s 에서 %s 탭만 현재 탭으로 표시한다',
    (role, path, current) => {
      renderTabBar(role, path)
      const links = screen.getAllByRole('link')
      for (const link of links) {
        if (link.textContent === current) {
          expect(link).toHaveAttribute('aria-current', 'page')
          expect(link).toHaveClass('font-bold')
        } else {
          expect(link).not.toHaveAttribute('aria-current')
          expect(link).toHaveClass('font-normal')
        }
      }
    },
  )

  it('잠긴 탭은 자물쇠를 붙이고 까닭을 이름 뒤에 읽어 주며, 누르면 그대로 그 경로로 간다', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/child']}>
        <TabBar role="child" locked={{ '/child/learn': '잠겨 있어요' }} />
        <Routes>
          <Route path="*" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>,
    )
    const learn = screen.getByRole('link', { name: '학습, 잠겨 있어요' })
    expect(learn).toHaveAttribute('data-locked')
    expect(learn.querySelector('[data-icon="lock"]')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '홈' })).not.toHaveAttribute(
      'data-locked',
    )
    await user.click(learn)
    expect(screen.getByTestId('location')).toHaveTextContent('/child/learn')
  })

  it('하위 경로(/child/learn)에서는 홈 탭이 켜지지 않는다', () => {
    renderTabBar('child', '/child/learn')
    expect(screen.getByRole('link', { name: '홈' })).not.toHaveAttribute(
      'aria-current',
    )
  })

  it('현재 탭 배경은 역할별 진한 색을 쓴다', () => {
    const { unmount } = renderTabBar('child', '/child')
    expect(screen.getByRole('link', { name: '홈' })).toHaveClass(
      'bg-primary-strong',
    )
    unmount()
    renderTabBar('guardian', '/guardian')
    expect(screen.getByRole('link', { name: '홈' })).toHaveClass(
      'bg-guardian-strong',
    )
  })

  it('탭을 누르면 그 경로로 이동하고 현재 탭이 바뀐다', async () => {
    renderTabBar('child', '/child')
    await userEvent.click(screen.getByRole('link', { name: '대피소' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/child/shelter')
    expect(screen.getByRole('link', { name: '대피소' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('글자와 아이콘은 두 역할 모두 흰색(surface)을 쓴다', () => {
    const { unmount } = renderTabBar('child', '/child')
    for (const link of screen.getAllByRole('link')) {
      expect(link).toHaveClass('text-surface')
      expect(link).not.toHaveClass('text-ink')
    }
    unmount()
    renderTabBar('guardian', '/guardian')
    for (const link of screen.getAllByRole('link')) {
      expect(link).toHaveClass('text-surface')
      expect(link).not.toHaveClass('text-ink')
    }
  })

  it('화면 아래에 고정되고 폰 프레임 폭 안에 머문다', () => {
    renderTabBar('child', '/child')
    const wrapper = screen.getByRole('navigation').parentElement
    expect(wrapper).toHaveClass(
      'fixed',
      'bottom-0',
      'inset-x-0',
      'mx-auto',
      'max-w-app',
    )
  })

  it('학습 카드 버튼(z-10)보다 앞에 그려진다', () => {
    renderTabBar('child', '/child')
    const wrapper = screen.getByRole('navigation').parentElement
    expect(wrapper).toHaveClass('z-30')
  })
})
