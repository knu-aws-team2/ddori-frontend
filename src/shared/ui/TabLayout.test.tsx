import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { TabLayout } from '@/shared/ui/TabLayout'

describe('TabLayout', () => {
  it('하위 라우트(Outlet)와 역할에 맞는 TabBar를 함께 그린다', () => {
    render(
      <MemoryRouter initialEntries={['/child/learn']}>
        <Routes>
          <Route path="/child" element={<TabLayout role="child" />}>
            <Route path="learn" element={<h1>학습 화면</h1>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    expect(
      screen.getByRole('heading', { level: 1, name: '학습 화면' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('navigation', { name: '아이 메뉴' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '학습' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('보호자 역할이면 보호자 TabBar를 그린다', () => {
    render(
      <MemoryRouter initialEntries={['/guardian']}>
        <Routes>
          <Route path="/guardian" element={<TabLayout role="guardian" />}>
            <Route index element={<h1>보호자 홈</h1>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )
    expect(
      screen.getByRole('navigation', { name: '보호자 메뉴' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '기록' })).toBeInTheDocument()
  })

  it('콘텐츠 아래에 TabBar 높이만큼 여백을 둔다', () => {
    render(
      <MemoryRouter initialEntries={['/child']}>
        <TabLayout role="child">
          <h1>아이 홈</h1>
        </TabLayout>
      </MemoryRouter>,
    )
    const content = screen.getByRole('heading', {
      name: '아이 홈',
    }).parentElement
    expect(content).toHaveAttribute('data-tab-content')
    expect(content?.className).toContain('120px')
  })
})
