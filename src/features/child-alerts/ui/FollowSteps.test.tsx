import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ActionCardStep } from '@/entities/alert/action-cards'
import { FollowSteps } from '@/features/child-alerts/ui/FollowSteps'
import { useActionCards } from '@/features/child-alerts/use-action-cards'

const CARDS: ActionCardStep[] = [
  { step: 1, text: '책상 밑으로 들어가 다리를 잡아요' },
  { step: 2, text: '흔들림이 멈추면 계단으로 나가요' },
  { step: 3, text: '밖에 나오면 가방으로 머리를 감싸요' },
  { step: 4, text: '운동장처럼 넓은 곳으로 가요' },
]

function Harness({ cards }: { cards: ActionCardStep[] }) {
  const progress = useActionCards(31, cards)
  return <FollowSteps progress={progress} />
}

function setup(cards: ActionCardStep[] = CARDS) {
  const user = userEvent.setup()
  render(<Harness cards={cards} />)
  const follow = () => within(screen.getByRole('region', { name: '따라 해요' }))
  const cardButtons = () => follow().getAllByRole('button')
  const status = () => follow().getByRole('status')
  return { user, cardButtons, status }
}

const originalScroll = Element.prototype.scrollIntoView
afterEach(() => {
  Element.prototype.scrollIntoView = originalScroll
})

describe('FollowSteps: 한 번에 한 단계씩 (#157, ALERT-03)', () => {
  it('처음에는 첫 카드 하나만 보이고, 남은 수를 알려 준다', () => {
    const { cardButtons, status } = setup()
    expect(cardButtons()).toHaveLength(1)
    expect(cardButtons()[0]).toHaveAccessibleName(CARDS[0]!.text)
    expect(cardButtons()[0]).toHaveAttribute('aria-pressed', 'false')
    // 눌러야 다음이 나온다는 것을 알려 준다
    expect(status()).toHaveTextContent('했으면 카드를 눌러요.')
    expect(status()).toHaveTextContent('뒤에 3개 더 있어요.')
  })

  it('체크하면 그 카드는 완료로 남고 바로 아래에 다음 카드가 올라온다', async () => {
    const { user, cardButtons, status } = setup()
    await user.click(cardButtons()[0]!)

    const [first, second] = cardButtons()
    expect(cardButtons()).toHaveLength(2)
    expect(first).toHaveAttribute('aria-pressed', 'true')
    expect(second).toHaveAccessibleName(CARDS[1]!.text)
    expect(second).toHaveAttribute('aria-pressed', 'false')
    // 새로 올라온 카드만 등장 움직임이 있고, 움직임 줄이기 설정이면 멈춘다
    expect(second?.closest('li')).toHaveClass(
      'animate-help-in',
      'motion-reduce:animate-none',
    )
    expect(first?.closest('li')).not.toHaveClass('animate-help-in')
    expect(status()).toHaveTextContent('뒤에 2개 더 있어요.')
  })

  it('새로 올라온 카드는 탭바에 가리지 않게 화면 안으로 스크롤한다', async () => {
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    const { user, cardButtons } = setup()
    // 처음 그릴 때는 화면을 움직이지 않는다
    expect(scroll).not.toHaveBeenCalled()

    await user.click(cardButtons()[0]!)
    expect(scroll).toHaveBeenCalledTimes(1)
    expect(scroll.mock.contexts[0]).toBe(cardButtons()[1]!.closest('li'))
    expect(scroll).toHaveBeenCalledWith(
      expect.objectContaining({ block: 'nearest' }),
    )
    expect(cardButtons()[1]!.closest('li')?.className).toMatch(/scroll-mb-/)

    // 되돌릴 때는 움직이지 않는다
    await user.click(cardButtons()[0]!)
    expect(scroll).toHaveBeenCalledTimes(1)
  })

  it('마지막 카드가 나오면 남은 수 없이 누르라는 말만 남고, 다 하면 칭찬한다', async () => {
    const { user, cardButtons, status } = setup()
    for (let index = 0; index < CARDS.length - 1; index += 1) {
      await user.click(cardButtons()[index]!)
    }
    expect(cardButtons()).toHaveLength(4)
    expect(status()).toHaveTextContent(/^했으면 카드를 눌러요\.$/)

    await user.click(cardButtons()[3]!)
    for (const button of cardButtons()) {
      expect(button).toHaveAttribute('aria-pressed', 'true')
    }
    expect(status()).toHaveTextContent('다 따라 했어요. 잘했어요!')
  })

  it('체크한 카드를 다시 누르면 그 카드부터 뒤 카드까지 모두 되돌린다', async () => {
    const { user, cardButtons, status } = setup()
    await user.click(cardButtons()[0]!)
    await user.click(cardButtons()[1]!)
    expect(cardButtons()).toHaveLength(3)

    await user.click(cardButtons()[0]!)
    expect(cardButtons()).toHaveLength(1)
    expect(cardButtons()[0]).toHaveAttribute('aria-pressed', 'false')
    expect(status()).toHaveTextContent('뒤에 3개 더 있어요.')

    // 다시 1번을 하면 2번은 미완료로 새로 나온다
    await user.click(cardButtons()[0]!)
    expect(cardButtons()).toHaveLength(2)
    expect(cardButtons()[1]).toHaveAttribute('aria-pressed', 'false')
  })

  it('카드가 한 장이면 남은 수 없이 그 카드만 보인다', () => {
    const { cardButtons, status } = setup(CARDS.slice(0, 1))
    expect(cardButtons()).toHaveLength(1)
    expect(status()).toHaveTextContent(/^했으면 카드를 눌러요\.$/)
  })

  it('칸이 다시 그려지면 이미 나온 카드는 다시 올라오지 않는다', async () => {
    // K-04(괜찮아요 완료)에 갔다가 돌아오면 칸은 새로 그려지지만 진행은 부모에 남는다
    function Toggle() {
      const progress = useActionCards(31, CARDS)
      const [open, setOpen] = useState(true)
      return (
        <>
          <button type="button" onClick={() => setOpen((v) => !v)}>
            칸 다시 그리기
          </button>
          {open && <FollowSteps progress={progress} />}
        </>
      )
    }
    const user = userEvent.setup()
    render(<Toggle />)
    const follow = () =>
      within(screen.getByRole('region', { name: '따라 해요' }))
    await user.click(follow().getByRole('button', { name: CARDS[0]!.text }))
    await user.click(follow().getByRole('button', { name: CARDS[1]!.text }))

    const toggle = screen.getByRole('button', { name: '칸 다시 그리기' })
    await user.click(toggle)
    await user.click(toggle)
    for (const item of follow().getAllByRole('listitem')) {
      expect(item).not.toHaveClass('animate-help-in')
    }
    // 그 뒤에 새로 나온 카드는 올라온다
    await user.click(follow().getByRole('button', { name: CARDS[2]!.text }))
    expect(
      follow().getByRole('button', { name: CARDS[3]!.text }).closest('li'),
    ).toHaveClass('animate-help-in')
  })

  it('카드가 나중에 도착하면 화면을 움직이지 않고, 첫 카드도 올라오지 않는다', async () => {
    // 상세를 다시 불러와 성공했거나, 카드 없는 알림을 보다가 카드 있는 알림이 새로 온 경우다.
    // 아이가 누르지 않았는데 첫 카드로 내려가면 응답 버튼이 화면 위로 밀려난다
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    const { rerender } = render(<Harness cards={[]} />)
    rerender(<Harness cards={CARDS} />)

    const follow = within(screen.getByRole('region', { name: '따라 해요' }))
    expect(follow.getAllByRole('button')).toHaveLength(1)
    expect(scroll).not.toHaveBeenCalled()
    expect(follow.getByRole('listitem')).not.toHaveClass('animate-help-in')

    // 그 뒤에 체크해서 나온 카드는 평소처럼 올라오고 스크롤한다
    await userEvent.setup().click(follow.getByRole('button'))
    expect(scroll).toHaveBeenCalledTimes(1)
    expect(
      follow.getByRole('button', { name: CARDS[1]!.text }).closest('li'),
    ).toHaveClass('animate-help-in')
  })

  it('카드가 없으면 따라 해요 칸을 그리지 않는다', () => {
    render(<Harness cards={[]} />)
    expect(
      screen.queryByRole('region', { name: '따라 해요' }),
    ).not.toBeInTheDocument()
  })
})
