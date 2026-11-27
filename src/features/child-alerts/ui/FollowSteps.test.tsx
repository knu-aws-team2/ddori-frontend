import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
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

describe('FollowSteps: 한 번에 한 단계씩 (#157, ALERT-03)', () => {
  it('처음에는 첫 카드 하나만 보이고, 남은 수를 알려 준다', () => {
    const { cardButtons, status } = setup()
    expect(cardButtons()).toHaveLength(1)
    expect(cardButtons()[0]).toHaveAccessibleName(CARDS[0]!.text)
    expect(cardButtons()[0]).toHaveAttribute('aria-pressed', 'false')
    expect(status()).toHaveTextContent('3개 남았어요')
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
    expect(status()).toHaveTextContent('2개 남았어요')
  })

  it('마지막 카드가 나오면 남은 수는 사라지고, 다 하면 칭찬한다', async () => {
    const { user, cardButtons, status } = setup()
    for (let index = 0; index < CARDS.length - 1; index += 1) {
      await user.click(cardButtons()[index]!)
    }
    expect(cardButtons()).toHaveLength(4)
    expect(status()).toHaveTextContent('')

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
    expect(status()).toHaveTextContent('3개 남았어요')

    // 다시 1번을 하면 2번은 미완료로 새로 나온다
    await user.click(cardButtons()[0]!)
    expect(cardButtons()).toHaveLength(2)
    expect(cardButtons()[1]).toHaveAttribute('aria-pressed', 'false')
  })

  it('카드가 한 장이면 남은 수 없이 그 카드만 보인다', () => {
    const { cardButtons, status } = setup(CARDS.slice(0, 1))
    expect(cardButtons()).toHaveLength(1)
    expect(status()).toHaveTextContent('')
  })

  it('카드가 없으면 따라 해요 칸을 그리지 않는다', () => {
    render(<Harness cards={[]} />)
    expect(
      screen.queryByRole('region', { name: '따라 해요' }),
    ).not.toBeInTheDocument()
  })
})
