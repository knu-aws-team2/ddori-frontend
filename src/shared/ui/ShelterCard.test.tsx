import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ShelterCard } from '@/shared/ui/ShelterCard'

describe('ShelterCard', () => {
  it('대피소 이름, 거리 설명, 핀 아이콘을 연두 카드에 보여 준다', () => {
    const { container } = render(
      <ShelterCard name="하늘초등학교 운동장" detail="350m, 도보 5분" />,
    )
    expect(screen.getByText('하늘초등학교 운동장')).toBeInTheDocument()
    expect(screen.getByText('350m, 도보 5분')).toBeInTheDocument()
    expect(container.firstChild).toHaveClass('bg-primary-soft', 'rounded-card')
    expect(container.querySelector('[data-icon="pin"]')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('보조 설명이 없으면 이름만 보여 준다', () => {
    render(<ShelterCard name="행복주민센터" />)
    expect(screen.getByText('행복주민센터')).toBeInTheDocument()
  })

  it('onClick을 넘기면 누를 수 있는 버튼으로 그려진다', async () => {
    const onClick = vi.fn()
    render(
      <ShelterCard
        name="푸른체육관"
        detail="1.1km, 도보 15분"
        onClick={onClick}
      />,
    )
    const button = screen.getByRole('button', {
      name: '푸른체육관, 1.1km, 도보 15분',
    })
    await userEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(button).not.toHaveAttribute('aria-pressed')
  })

  it('detailVariant 로 보조 설명 모양을 바꾼다', () => {
    const { rerender } = render(
      <ShelterCard name="푸른체육관" detail="350m, 도보 5분" />,
    )
    expect(screen.getByText('350m, 도보 5분')).toHaveClass(
      'text-meta',
      'text-ink-muted',
    )

    rerender(
      <ShelterCard
        name="푸른체육관"
        detail="350m, 도보 5분"
        detailVariant="distance"
      />,
    )
    expect(screen.getByText('350m, 도보 5분')).toHaveClass(
      'text-label',
      'font-bold',
      'text-ink',
    )

    rerender(
      <ShelterCard
        name="푸른체육관"
        detail="대구광역시 북구 아주 긴 주소 123"
        detailVariant="address"
      />,
    )
    expect(screen.getByText('대구광역시 북구 아주 긴 주소 123')).toHaveClass(
      'truncate',
    )
  })

  it('selected 를 넘기면 aria-pressed 와 테두리로 고른 카드를 알려 준다', () => {
    const { rerender } = render(
      <ShelterCard name="푸른체육관" onClick={() => {}} selected />,
    )
    const button = screen.getByRole('button', { name: '푸른체육관' })
    expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(button).toHaveClass('ring-2', 'ring-ink')

    rerender(
      <ShelterCard name="푸른체육관" onClick={() => {}} selected={false} />,
    )
    expect(button).toHaveAttribute('aria-pressed', 'false')
    expect(button).not.toHaveClass('ring-2')
  })

  it('tone 이 guardian 이면 보호자 분홍 카드와 아이콘 상자로 그린다', () => {
    const { container } = render(
      <ShelterCard name="행복주민센터" tone="guardian" />,
    )
    expect(container.firstChild).toHaveClass('bg-guardian-soft')
    expect(container.firstChild).not.toHaveClass('bg-primary-soft')
    expect(
      container.querySelector('[data-icon="pin"]')?.parentElement,
    ).toHaveClass('bg-guardian-muted', 'text-guardian-strong')
  })
})
