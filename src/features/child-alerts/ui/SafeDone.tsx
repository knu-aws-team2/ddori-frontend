import type { ActionCardStep } from '@/entities/alert/action-cards'
import { alertMessages } from '@/features/child-alerts/messages'
import { Bubble } from '@/shared/ui/Bubble'
import { HeroCard } from '@/shared/ui/HeroCard'

/**
 * K-04 "괜찮아요" 뒤(Figma 50:229).
 * - 또또 말풍선은 그 알림 행동 카드의 마지막 문장이다. 카드가 없으면 그리지 않는다.
 * - Figma 의 "괜찮아요 배지" 카드는 그런 배지가 없어서 뺐다.
 */
export function SafeDone({ cards }: { cards: readonly ActionCardStep[] }) {
  const tip = cards.at(-1)?.text
  return (
    <>
      <HeroCard
        character="toto-cheer"
        tone="green"
        title={alertMessages.safeTitle}
      />
      {tip && <Bubble>{tip}</Bubble>}
      <section
        aria-labelledby="shelters-heading"
        className="flex flex-col gap-3"
      >
        <h2
          id="shelters-heading"
          className="px-2 pt-3 pb-1 font-display text-section text-ink"
        >
          {alertMessages.sheltersHeading}
        </h2>
        {/* TODO: #15 머지 후 Card/대피소로 교체 */}
        <p className="rounded-card bg-primary-soft p-4 text-center text-body-sm text-ink-muted">
          {alertMessages.sheltersSoon}
        </p>
      </section>
    </>
  )
}
