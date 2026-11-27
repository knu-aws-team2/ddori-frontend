import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HeroCard, type HeroCharacter } from '@/shared/ui/HeroCard'

describe('HeroCard', () => {
  it('제목을 h2로, 설명을 그 아래에 보여 준다', () => {
    render(
      <HeroCard
        character="toto"
        tone="green"
        title="안녕! 나는 안전친구 또또야"
        description="재난문자가 오면 쉬운 말로 알려 줄게!"
      />,
    )
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: '안녕! 나는 안전친구 또또야',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('재난문자가 오면 쉬운 말로 알려 줄게!'),
    ).toBeInTheDocument()
  })

  it('설명이 없으면 제목만 그린다', () => {
    const { container } = render(
      <HeroCard character="toto-cheer" tone="green" title="잘했어요!" />,
    )
    expect(container.querySelectorAll('p')).toHaveLength(0)
  })

  it('제목의 \\n 은 줄바꿈으로 보여 준다', () => {
    render(
      <HeroCard
        character="toto-evacuate"
        tone="red"
        title={'땅이 흔들리고 있어요!\n지금 바로 몸을 지켜요!'}
      />,
    )
    const heading = screen.getByRole('heading', { level: 2 })
    expect(heading.textContent).toBe(
      '땅이 흔들리고 있어요!\n지금 바로 몸을 지켜요!',
    )
    expect(heading).toHaveClass('whitespace-pre-line')
  })

  it.each([
    ['green', 'bg-success-status', 'bg-primary'],
    ['red', 'bg-danger-hero', 'bg-danger-muted'],
    ['pink', 'bg-guardian-muted', 'bg-guardian'],
    ['yellow', 'bg-accent-soft', 'bg-accent'],
  ] as const)('tone %s 는 카드 %s, 원 %s 를 쓴다', (tone, card, circle) => {
    const { container } = render(
      <HeroCard character="toto" tone={tone} title="제목" />,
    )
    expect(container.firstChild).toHaveClass(card)
    expect(container.querySelector('[data-hero-circle]')).toHaveClass(circle)
  })

  it('캐릭터마다 다른 그림을 쓰고, 그림은 장식으로 숨긴다', () => {
    const names: HeroCharacter[] = [
      'toto',
      'toto-evacuate',
      'toto-cheer',
      'riri',
    ]
    const sources = names.map((character) => {
      const { container, unmount } = render(
        <HeroCard character={character} tone="green" title="제목" />,
      )
      const img = container.querySelector('img')
      expect(img).toHaveAttribute('alt', '')
      expect(img).toHaveAttribute('data-character', character)
      const src = img?.getAttribute('src')
      unmount()
      return src
    })
    expect(new Set(sources).size).toBe(names.length)
  })

  it('badge가 있으면 오른쪽 위에 이름 있는 아이콘 배지를 보여 준다', () => {
    const { container } = render(
      <HeroCard
        character="toto-evacuate"
        tone="red"
        title="땅이 흔들려요"
        badge={{ icon: 'earthquake', label: '지진' }}
      />,
    )
    const badge = screen.getByRole('img', { name: '지진' })
    expect(badge).toHaveClass('bg-danger')
    expect(
      container.querySelector('[data-icon="earthquake"]'),
    ).toBeInTheDocument()
  })

  it('badge가 없으면 배지를 그리지 않는다', () => {
    render(<HeroCard character="toto" tone="green" title="제목" />)
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('motion 이 없으면 퍼지는 원을 그리지 않는다', () => {
    const { container } = render(
      <HeroCard character="toto" tone="green" title="제목" />,
    )
    expect(container.querySelector('[data-hero-ripple]')).toBeNull()
    expect(container.firstChild).not.toHaveClass('animate-result-in')
  })

  it('alert 는 카드가 나타난 뒤 원 두 개가 반 박자 차이로 퍼진다', () => {
    const { container } = render(
      <HeroCard
        character="toto-evacuate"
        tone="red"
        title="제목"
        motion="alert"
      />,
    )
    expect(container.firstChild).toHaveClass('animate-result-in')
    const ripples = [...container.querySelectorAll('[data-hero-ripple]')]
    expect(ripples).toHaveLength(2)
    expect(ripples.map((r) => (r as HTMLElement).style.animationDelay)).toEqual(
      ['450ms', '1350ms'],
    )
    for (const ripple of ripples) {
      expect(ripple).toHaveClass(
        'animate-hero-ripple',
        'bg-danger-muted',
        'motion-reduce:animate-none',
      )
      expect(ripple).toHaveAttribute('aria-hidden')
    }
  })

  it('hello 는 옅은 원 하나만 퍼지고 캐릭터는 그대로다', () => {
    const { container } = render(
      <HeroCard character="toto" tone="green" title="제목" motion="hello" />,
    )
    const ripples = container.querySelectorAll('[data-hero-ripple]')
    expect(ripples).toHaveLength(1)
    expect(ripples[0]).toHaveClass('animate-hero-ripple-soft', 'bg-primary')
    expect(container.querySelector('[data-character]')).not.toHaveClass(
      'animate-toto-hop',
    )
  })

  it('cheer 는 원 하나가 퍼지고 캐릭터가 한 번 뛴다', () => {
    const { container } = render(
      <HeroCard
        character="toto-cheer"
        tone="green"
        title="제목"
        motion="cheer"
      />,
    )
    expect(container.querySelectorAll('[data-hero-ripple]')).toHaveLength(1)
    const character = container.querySelector('[data-character]')
    expect(character).toHaveClass(
      'animate-toto-hop',
      'motion-reduce:animate-none',
    )
    expect(character?.parentElement).not.toHaveClass('overflow-hidden')
  })
})
