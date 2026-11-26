import type { ActionCard } from '@/entities/alert/api'

/** 글이 있는 행동 카드. */
export type ActionCardStep = { step: number | null; text: string }

/**
 * 상세의 actionCards 를 보여 줄 순서로 정리한다.
 * 글이 비어 있는 카드는 빼고, step 오름차순으로 둔다. step 이 없으면 받은 순서대로 뒤에 둔다.
 * 카드를 어디까지 했는지 같은 진행 상태는 `features/child-alerts/use-action-cards` 가 맡는다.
 */
export function sortActionCards(
  cards: readonly ActionCard[] | null | undefined,
): ActionCardStep[] {
  return (cards ?? [])
    .filter(
      (card): card is ActionCard & { text: string } =>
        typeof card.text === 'string' && card.text.trim() !== '',
    )
    .map((card, order) => ({
      step: typeof card.step === 'number' ? card.step : null,
      text: card.text,
      order,
    }))
    .sort(
      (a, b) =>
        (a.step ?? Infinity) - (b.step ?? Infinity) || a.order - b.order,
    )
    .map(({ step, text }) => ({ step, text }))
}
