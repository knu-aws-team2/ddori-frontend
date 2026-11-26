import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { routes } from '@/app/routes'
import { renderWithProviders } from '@/shared/test/render-with-providers'

function renderStart() {
  return renderWithProviders(routes, { initialEntries: ['/'] })
}

describe('StartPage', () => {
  it('로고를 또리라는 이름의 h1 으로 보여 준다', () => {
    renderStart()
    expect(
      screen.getByRole('heading', { level: 1, name: '또리' }),
    ).toBeInTheDocument()
  })

  it('또또와 리리 캐릭터 이미지를 보여 준다', () => {
    renderStart()
    expect(screen.getByRole('img', { name: '또또' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: '리리' })).toBeInTheDocument()
  })

  it('서비스 소개 문구를 보여 준다', () => {
    renderStart()
    expect(screen.getByText('어려운 재난문자를 쉬운 말로,')).toBeInTheDocument()
    expect(screen.getByText('보호자에게는 바로 연결')).toBeInTheDocument()
  })

  it('시작하기를 누르면 보호자 회원가입으로 간다', async () => {
    const { router } = renderStart()
    const start = screen.getByRole('link', { name: '시작하기' })
    expect(start).toHaveAttribute('href', '/signup')
    expect(start).toHaveClass('bg-ink', 'text-surface', 'h-16')
    await userEvent.click(start)
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /^(보호자 )?회원가입$/,
      }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/signup')
  })

  it('로고는 로고 전용 글꼴과 크기를 쓴다(Figma 55:1965)', () => {
    renderStart()
    expect(screen.getByRole('heading', { level: 1, name: '또리' })).toHaveClass(
      'font-logo',
      'text-logo',
      'font-bold',
    )
  })

  it('로그인을 누르면 보호자 로그인으로 간다', async () => {
    const { router } = renderStart()
    const login = screen.getByRole('link', { name: '로그인' })
    expect(login).toHaveAttribute('href', '/login')
    await userEvent.click(login)
    expect(
      await screen.findByRole('heading', { level: 1, name: '보호자 로그인' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
  })
})
