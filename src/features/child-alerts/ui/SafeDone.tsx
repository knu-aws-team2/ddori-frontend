import type { ActionCardStep } from '@/entities/alert/action-cards'
import { alertMessages } from '@/features/child-alerts/messages'
import { NearbyShelters } from '@/features/child-alerts/ui/NearbyShelters'
import { Bubble } from '@/shared/ui/Bubble'
import { Button } from '@/shared/ui/Button'
import { HeroCard } from '@/shared/ui/HeroCard'

/**
 * K-04 "괜찮아요" 뒤(Figma 50:229).
 * - 또또 말풍선은 그 알림 행동 카드의 마지막 문장이다. 카드가 없으면 그리지 않는다.
 * - 가까운 대피소 3곳은 NearbyShelters 가 그린다.
 * - Figma 의 "괜찮아요 배지" 카드는 그런 배지가 없어서 뺐다.
 * - "다 봤어요"를 누르면 30분을 기다리지 않고 평상시 화면(K-01)으로 돌아간다.
 */
export function SafeDone({
  cards,
  onDismiss,
}: {
  cards: readonly ActionCardStep[]
  onDismiss: () => void
}) {
  const tip = cards.at(-1)?.text
  return (
    <>
      <HeroCard
        character="toto-cheer"
        tone="green"
        title={alertMessages.safeTitle}
        motion="cheer"
      />
      {tip && <Bubble>{tip}</Bubble>}
      <NearbyShelters />
      <Button color="green" size="L" className="mt-2" onClick={onDismiss}>
        {alertMessages.safeDoneConfirm}
      </Button>
    </>
  )
}
