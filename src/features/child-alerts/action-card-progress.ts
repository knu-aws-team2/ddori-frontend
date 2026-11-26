import type { ActionCardStep } from '@/entities/alert/action-cards'

export type ActionCardProgress = {
  items: { number: number; text: string; done: boolean; current: boolean }[]
  /** 지금 할 카드의 index. 다 했거나 카드가 없으면 null. */
  current: number | null
  doneCount: number
  total: number
  allDone: boolean
}

/** 카드와 체크한 index 로 화면에 그릴 진행 상태를 만든다. 현재는 첫 미완료 카드다. */
export function actionCardProgress(
  cards: readonly ActionCardStep[],
  done: ReadonlySet<number>,
): ActionCardProgress {
  const flags = cards.map((_, index) => done.has(index))
  const firstOpen = flags.indexOf(false)
  const current = firstOpen === -1 ? null : firstOpen
  const doneCount = flags.filter(Boolean).length
  return {
    items: cards.map((card, index) => ({
      number: index + 1,
      text: card.text,
      done: flags[index],
      current: index === current,
    })),
    current,
    doneCount,
    total: cards.length,
    allDone: cards.length > 0 && doneCount === cards.length,
  }
}
