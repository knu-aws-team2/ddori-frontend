import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
    ['danger', 'bg-danger', 'bg-danger-muted'],
    ['pink', 'bg-guardian-muted', 'bg-guardian'],
    ['yellow', 'bg-accent-soft', 'bg-accent'],
  ] as const)('tone %s 는 카드 %s, 원 %s 를 쓴다', (tone, card, circle) => {
    const { container } = render(
      <HeroCard character="toto" tone={tone} title="제목" />,
    )
    expect(container.firstChild).toHaveClass(card)
    expect(container.querySelector('[data-hero-circle]')).toHaveClass(circle)
  })

  it('compact 면 그림 칸만 줄이고, 기본은 원래 크기다', () => {
    const { container, rerender } = render(
      <HeroCard character="toto" tone="red" title="제목" />,
    )
    const figure = () => container.querySelector('[data-hero-figure]')
    expect(figure()).not.toHaveClass('[zoom:0.62]')
    rerender(<HeroCard character="toto" tone="red" title="제목" compact />)
    expect(figure()).toHaveClass('[zoom:0.62]')
  })
  it('캐릭터마다 다른 그림을 쓰고, 그림은 장식으로 숨긴다', () => {
    const names: HeroCharacter[] = [
      'toto',
      'toto-evacuate',
      'toto-cheer',
      'riri',
      'riri-urgent',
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

  describe('그림은 다 받은 뒤에 보인다 (#146)', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    const characterOf = (container: HTMLElement) =>
      container.querySelector('img[data-character]') as HTMLImageElement

    it('받기 전에는 투명하고, 다 받으면 나타난다', () => {
      const { container } = render(
        <HeroCard character="toto-evacuate" tone="red" title="제목" />,
      )
      const img = characterOf(container)
      expect(img).toHaveAttribute('data-loaded', 'false')
      expect(img).toHaveClass('opacity-0')

      fireEvent.load(img)

      expect(img).toHaveAttribute('data-loaded', 'true')
      expect(img).toHaveClass('opacity-100')
      expect(img).toHaveClass(
        'transition-opacity',
        'motion-reduce:transition-none',
      )
    })

    it('이미 받아 둔 그림은 처음부터 보인다', () => {
      vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(
        true,
      )
      vi.spyOn(
        HTMLImageElement.prototype,
        'naturalWidth',
        'get',
      ).mockReturnValue(470)
      const { container } = render(
        <HeroCard character="toto-evacuate" tone="red" title="제목" />,
      )
      expect(characterOf(container)).toHaveAttribute('data-loaded', 'true')
    })

    it('캐릭터가 바뀌면 새 그림을 받을 때까지 다시 투명하다', () => {
      const { container, rerender } = render(
        <HeroCard character="toto" tone="green" title="제목" />,
      )
      fireEvent.load(characterOf(container))
      expect(characterOf(container)).toHaveAttribute('data-loaded', 'true')

      rerender(<HeroCard character="toto-cheer" tone="green" title="제목" />)

      expect(characterOf(container)).toHaveAttribute(
        'data-character',
        'toto-cheer',
      )
      expect(characterOf(container)).toHaveAttribute('data-loaded', 'false')
    })

    it('그림을 못 받아도 제목과 원은 그대로 두고 그림만 숨긴다', () => {
      const { container } = render(
        <HeroCard character="riri" tone="pink" title="제목" />,
      )
      fireEvent.error(characterOf(container))

      expect(characterOf(container)).toHaveAttribute('data-loaded', 'false')
      expect(
        screen.getByRole('heading', { level: 2, name: '제목' }),
      ).toBeInTheDocument()
      expect(container.querySelector('[data-hero-circle]')).toBeInTheDocument()
    })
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

  it('urgent 는 카드는 그대로 두고 원 두 개만 반 박자 차이로 3번 퍼진다', () => {
    const { container } = render(
      <HeroCard character="riri" tone="red" title="제목" motion="urgent" />,
    )
    expect(container.firstChild).not.toHaveClass('animate-result-in')
    const ripples = [...container.querySelectorAll('[data-hero-ripple]')]
    expect(ripples.map((r) => (r as HTMLElement).style.animationDelay)).toEqual(
      ['200ms', '1100ms'],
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

  it('motion 이 바뀌면 replayKey 가 같아도 원을 새로 그린다', () => {
    const { container, rerender } = render(
      <HeroCard
        character="toto-evacuate"
        tone="red"
        title="제목"
        motion="alert"
      />,
    )
    const before = [...container.querySelectorAll('[data-hero-ripple]')]
    rerender(
      <HeroCard
        character="toto-evacuate"
        tone="red"
        title="제목"
        motion="urgent"
      />,
    )
    const after = [...container.querySelectorAll('[data-hero-ripple]')]
    expect(after).toHaveLength(2)
    expect(after[0]).not.toBe(before[0])
    expect(after[1]).not.toBe(before[1])
  })

  it('tone 이 바뀌면 카드와 원 색이 넘어가도록 배경색 전환을 둔다', () => {
    const { container } = render(
      <HeroCard character="riri" tone="yellow" title="제목" />,
    )
    const transition = [
      'transition-[background-color]',
      'duration-400',
      'ease-[ease]',
    ]
    expect(container.firstChild).toHaveClass(...transition)
    expect(container.querySelector('[data-hero-circle]')).toHaveClass(
      ...transition,
    )
  })

  it('replayKey 가 바뀌면 원만 새로 그려 다시 퍼지고, 카드와 그림은 그대로 둔다', () => {
    const { container, rerender } = render(
      <HeroCard
        character="riri"
        tone="yellow"
        title="제목"
        motion="hello"
        replayKey={1}
      />,
    )
    const card = container.firstChild
    const circle = container.querySelector('[data-hero-circle]')
    const ripple = container.querySelector('[data-hero-ripple]')
    rerender(
      <HeroCard
        character="riri"
        tone="green"
        title="제목"
        motion="hello"
        replayKey={2}
      />,
    )
    expect(container.firstChild).toBe(card)
    expect(container.querySelector('[data-hero-circle]')).toBe(circle)
    expect(container.querySelector('[data-hero-circle]')).toHaveClass(
      'bg-primary',
    )
    const replayed = container.querySelector('[data-hero-ripple]')
    expect(replayed).not.toBe(ripple)
    expect(replayed).toHaveClass('animate-hero-ripple-soft', 'bg-primary')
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

  it('figureAction 으로 넘긴 것을 그림 오른쪽 아래, 문장 바로 위에 그린다 (#160)', () => {
    render(
      <HeroCard
        character="toto-evacuate"
        tone="red"
        title="제목"
        compact
        figureAction={<button type="button">소리로 듣기</button>}
      />,
    )
    const button = screen.getByRole('button', { name: '소리로 듣기' })
    const slot = button.parentElement
    // 그림 칸 바로 오른쪽 바닥에 붙인다. 문장 위라 글자를 가리지 않고, 카드 높이도 그대로다
    expect(slot).toHaveClass('absolute', 'bottom-2.5', 'left-full')
    expect(slot?.previousElementSibling).toHaveAttribute('data-hero-figure')
    // 그림 칸만 zoom 으로 줄이므로 버튼은 줄지 않는다
    expect(slot?.closest('[class*="zoom"]')).toBeNull()
    expect(
      screen.getByRole('heading', { level: 2, name: '제목' }),
    ).not.toContainElement(button)
  })

  it('figureAction 은 그림이 작은(compact) 카드에서만 넘길 수 있다', () => {
    render(
      // @ts-expect-error 큰 그림 칸 옆에는 자리가 없어 카드 밖으로 잘린다
      <HeroCard
        character="toto"
        tone="red"
        title="제목"
        figureAction={<button type="button">소리</button>}
      />,
    )
    expect(screen.getByRole('button', { name: '소리' })).toBeInTheDocument()
  })

  it('figureAction 이 없으면 그 자리를 그리지 않는다', () => {
    const { container } = render(
      <HeroCard character="toto" tone="green" title="제목" />,
    )
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(container.querySelector('[data-hero-figure-action]')).toBeNull()
  })
})
