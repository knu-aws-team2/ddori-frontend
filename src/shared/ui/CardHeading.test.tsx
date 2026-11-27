import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CardHeading } from '@/shared/ui/CardHeading'

describe('CardHeading', () => {
  it('제목을 id 가 붙은 h2 로 보여 준다', () => {
    render(
      <CardHeading id="h" icon="family" title="연결된 아이" tone="guardian" />,
    )
    const heading = screen.getByRole('heading', {
      level: 2,
      name: '연결된 아이',
    })
    expect(heading).toHaveAttribute('id', 'h')
  })

  it('설명은 text-meta text-ink 로 보여 주고, 없으면 그리지 않는다', () => {
    const { rerender } = render(
      <CardHeading
        id="h"
        icon="family"
        title="제목"
        tone="guardian"
        description="2명"
      />,
    )
    expect(screen.getByText('2명')).toHaveClass('text-meta', 'text-ink')
    expect(screen.getByText('2명')).not.toHaveClass('text-ink-muted')
    rerender(<CardHeading id="h" icon="family" title="제목" tone="guardian" />)
    expect(screen.queryByText('2명')).not.toBeInTheDocument()
  })

  it.each([
    ['child', 'bg-primary-soft', 'text-primary-strong'],
    ['guardian', 'bg-guardian-muted', 'text-guardian-strong'],
    ['warning', 'bg-warning-soft', 'text-ink'],
  ] as const)('tone %s 는 아이콘 타일에 %s 를 쓴다', (tone, bg, fg) => {
    const { container } = render(
      <CardHeading id="h" icon="bell" title="제목" tone={tone} />,
    )
    const tile = container.querySelector('[data-icon="bell"]')?.parentElement
    expect(tile).toHaveClass('size-11', bg, fg)
  })

  it('children 을 제목 아래에 놓는다', () => {
    render(
      <CardHeading id="h" icon="bell" title="제목" tone="child">
        <p role="status">상태</p>
      </CardHeading>,
    )
    const heading = screen.getByRole('heading', { name: '제목' })
    const status = screen.getByRole('status')
    expect(
      heading.compareDocumentPosition(status) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })
})
