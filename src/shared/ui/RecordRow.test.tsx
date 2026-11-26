import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { RecordRow } from '@/shared/ui/RecordRow'

describe('RecordRow', () => {
  it('시각과 기록 내용을 분홍 배경 한 줄로 보여 준다', () => {
    const { container } = render(
      <RecordRow time="14:46">아이가 괜찮아요를 눌렀어요</RecordRow>,
    )
    expect(screen.getByText('14:46')).toHaveClass('text-guardian-strong')
    expect(screen.getByText('아이가 괜찮아요를 눌렀어요')).toBeInTheDocument()
    expect(container.firstChild).toHaveClass('bg-guardian-soft', 'rounded-md')
    expect(container.querySelector('[data-icon]')).not.toBeInTheDocument()
  })

  it('icon을 넘기면 시각 뒤에 아이콘을 함께 보여 준다', () => {
    const { container } = render(
      <RecordRow time="14:58" icon="badge" iconClassName="text-accent">
        괜찮아요 배지를 받았어요
      </RecordRow>,
    )
    const icon = container.querySelector('[data-icon="badge"]')
    expect(icon).toBeInTheDocument()
    expect(icon).toHaveClass('text-accent')
  })
})
