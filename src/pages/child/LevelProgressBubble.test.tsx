import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { LevelProgressBubble } from '@/pages/child/LevelProgressBubble'

describe('LevelProgressBubble', () => {
  it('처음에는 접혀 있고, 누르면 남은 포인트와 다음 칭호 말풍선이 열린다', async () => {
    const user = userEvent.setup()
    render(
      <LevelProgressBubble label="LV.2 꼬마 대원" totalPoints={42} level={2} />,
    )

    const trigger = screen.getByRole('button', {
      name: 'LV.2 꼬마 대원, 다음 레벨까지 18포인트 남음 (12/30)',
    })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(
      screen.queryByRole('region', { name: '다음 레벨 안내' }),
    ).not.toBeInTheDocument()

    await user.click(trigger)

    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const popover = screen.getByRole('region', { name: '다음 레벨 안내' })
    expect(popover).toHaveTextContent('다음 레벨까지 18P 남았어요')
    expect(popover).toHaveTextContent('12/30P')
    expect(popover).toHaveTextContent('다음 칭호 LV.3 용감한 대원')

    const bar = within(popover).getByRole('progressbar', {
      name: '레벨 포인트 진행률',
    })
    expect(bar).toHaveAttribute('aria-valuenow', '12')
    expect(bar).toHaveAttribute('aria-valuemin', '0')
    expect(bar).toHaveAttribute('aria-valuemax', '30')

    await user.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(
      screen.queryByRole('region', { name: '다음 레벨 안내' }),
    ).not.toBeInTheDocument()
  })

  it('바깥을 누르거나 Escape 키를 누르면 말풍선이 닫힌다', async () => {
    const user = userEvent.setup()
    render(
      <div>
        <LevelProgressBubble
          label="LV.1 새싹 대원"
          totalPoints={15}
          level={1}
        />
        <button type="button">바깥</button>
      </div>,
    )

    const trigger = screen.getByRole('button', { name: /LV\.1 새싹 대원/ })
    await user.click(trigger)
    expect(
      screen.getByRole('region', { name: '다음 레벨 안내' }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '바깥' }))
    expect(
      screen.queryByRole('region', { name: '다음 레벨 안내' }),
    ).not.toBeInTheDocument()

    await user.click(trigger)
    await user.keyboard('{Escape}')
    expect(
      screen.queryByRole('region', { name: '다음 레벨 안내' }),
    ).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()

    await user.click(trigger)
    expect(
      screen.getByRole('region', { name: '다음 레벨 안내' }),
    ).toBeInTheDocument()
    await user.tab()
    expect(screen.getByRole('button', { name: '바깥' })).toHaveFocus()
    expect(
      screen.queryByRole('region', { name: '다음 레벨 안내' }),
    ).not.toBeInTheDocument()
  })

  it('LV.5 이후에는 칭호가 유지되어 다음 레벨 문구로 안내한다', async () => {
    const user = userEvent.setup()
    render(
      <LevelProgressBubble
        label="LV.5 안전 지킴이"
        totalPoints={135}
        level={5}
      />,
    )

    await user.click(screen.getByRole('button', { name: /LV\.5 안전 지킴이/ }))
    expect(
      screen.getByRole('region', { name: '다음 레벨 안내' }),
    ).toHaveTextContent('다음 레벨 LV.6 안전 지킴이')
  })

  it('말풍선은 버블 쪽에서 짧게 펼쳐지고, 움직임 줄이기면 커지지 않는다', async () => {
    const user = userEvent.setup()
    render(
      <LevelProgressBubble label="LV.2 꼬마 대원" totalPoints={42} level={2} />,
    )

    const trigger = screen.getByRole('button', { name: /LV\.2 꼬마 대원/ })
    const expectedClasses = [
      'origin-top',
      'transition-[opacity,scale]',
      'duration-300',
      'ease-out',
      'starting:scale-90',
      'starting:opacity-0',
      'motion-reduce:transition-opacity',
      'motion-reduce:starting:scale-100',
      '-translate-x-1/2',
    ]

    await user.click(trigger)
    const firstPopover = screen.getByRole('region', { name: '다음 레벨 안내' })
    expect(firstPopover).toHaveClass(...expectedClasses)
    expect(firstPopover.querySelector('span[aria-hidden="true"]')).toHaveClass(
      '-translate-x-1/2',
      'rotate-45',
    )

    // 닫힐 때는 조건부 렌더로 바로 언마운트되고, 다시 열면 새 요소가 마운트되어 @starting-style 이 다시 동작한다.
    await user.click(trigger)
    expect(
      screen.queryByRole('region', { name: '다음 레벨 안내' }),
    ).not.toBeInTheDocument()

    await user.click(trigger)
    const reopenedPopover = screen.getByRole('region', {
      name: '다음 레벨 안내',
    })
    expect(reopenedPopover).not.toBe(firstPopover)
    expect(reopenedPopover).toHaveClass(...expectedClasses)
  })
})
