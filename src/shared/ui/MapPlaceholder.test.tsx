import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MapPlaceholder } from '@/shared/ui/MapPlaceholder'

describe('MapPlaceholder', () => {
  it('label이 없으면 장식 영역으로 숨기고 가운데에 핀을 그린다', () => {
    const { container } = render(<MapPlaceholder />)
    const root = container.firstChild as HTMLElement
    expect(root).toHaveAttribute('aria-hidden', 'true')
    expect(root).toHaveClass('from-map-from', 'to-map-to', 'rounded-md')

    const pin = container.querySelector('[data-map-pin]') as HTMLElement
    expect(pin).toHaveClass('bg-danger')
    expect(pin.style.left).toBe('50%')
    expect(pin.style.top).toBe('50%')
    expect(container.querySelector('[data-icon="pin"]')).toBeInTheDocument()
  })

  it('label과 pin 위치를 넘기면 이미지 역할과 해당 좌표로 그린다', () => {
    const { container } = render(
      <MapPlaceholder label="가까운 대피소 위치 지도" pin={{ x: 30, y: 70 }} />,
    )
    expect(
      screen.getByRole('img', { name: '가까운 대피소 위치 지도' }),
    ).toBeInTheDocument()

    const pin = container.querySelector('[data-map-pin]') as HTMLElement
    expect(pin.style.left).toBe('30%')
    expect(pin.style.top).toBe('70%')
  })
})
