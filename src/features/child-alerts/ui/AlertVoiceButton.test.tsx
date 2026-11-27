import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AlertVoiceState } from '@/features/child-alerts/use-alert-voice'
import { AlertVoiceButton } from '@/features/child-alerts/ui/AlertVoiceButton'

const voice = vi.hoisted(() => ({
  state: 'listen' as AlertVoiceState,
  press: vi.fn(),
}))

vi.mock('@/features/child-alerts/use-alert-voice', () => ({
  useAlertVoice: () => ({ state: voice.state, press: voice.press }),
}))

function renderAs(state: AlertVoiceState) {
  voice.state = state
  return render(<AlertVoiceButton alertId={31} text="땅이 흔들려요." />)
}

const waves = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('[data-voice-wave]'))

describe('AlertVoiceButton: 읽는 중 효과 (#160)', () => {
  beforeEach(() => {
    voice.press.mockReset()
  })

  it('아이콘만 두지 않고, 카드에서 떠 보이는 흰 버튼이다. 누르면 턱이 줄며 내려앉는다', () => {
    renderAs('listen')
    const button = screen.getByRole('button', { name: '소리로 듣기' })
    expect(button).toHaveClass(
      'size-12',
      'rounded-full',
      'bg-surface',
      'shadow-ledge-voice',
      'active:translate-y-0.75',
      'active:shadow-ledge-voice-pressed',
    )
  })

  it('평소에는 소리 물결 두 줄이 가만히 있고, 깜빡이는 원을 따로 깔지 않는다', () => {
    const { container } = renderAs('listen')
    expect(
      screen.getByRole('button', { name: '소리로 듣기' }),
    ).toBeInTheDocument()
    expect(waves(container)).toHaveLength(2)
    for (const wave of waves(container)) {
      expect(wave.getAttribute('class') ?? '').not.toMatch(/animate-/)
    }
    expect(container.querySelector('.animate-pulse')).toBeNull()
  })

  it('읽는 동안 물결이 안쪽부터 차례로 나타났다 사라진다', () => {
    const { container } = renderAs('playing')
    expect(
      screen.getByRole('button', { name: '읽고 있어요' }),
    ).toBeInTheDocument()
    const [inner, outer] = waves(container)
    for (const wave of [inner, outer]) {
      expect(wave).toHaveClass(
        'animate-voice-wave',
        'motion-reduce:animate-none',
      )
    }
    expect((inner as SVGElement).style.animationDelay).toBe('')
    expect((outer as SVGElement).style.animationDelay).toBe('200ms')
    expect(container.querySelector('.animate-pulse')).toBeNull()
  })

  it('준비하는 동안 물결이 옅게 천천히 깜빡인다', () => {
    const { container } = renderAs('preparing')
    expect(
      screen.getByRole('button', { name: '소리를 준비하고 있어요' }),
    ).toBeInTheDocument()
    expect(waves(container)).toHaveLength(2)
    for (const wave of waves(container)) {
      expect(wave).toHaveClass(
        'animate-voice-preparing',
        'motion-reduce:animate-none',
      )
    }
  })

  it('읽을 방법이 없으면 버튼을 그리지 않는다', () => {
    renderAs('hidden')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
