import { useMemo, useState } from 'react'
import type { ActionCardStep } from '@/entities/alert/action-cards'
import {
  actionCardProgress,
  type ActionCardProgress,
} from '@/features/child-alerts/action-card-progress'

const EMPTY: readonly ActionCardStep[] = []

/**
 * 카드를 어디까지 했는지(화면 안 상태). 알림이 바뀌거나 카드 글이 바뀌면 처음부터 다시 한다.
 * cards 는 매 렌더 새 배열일 수 있어 정체성이 아니라 글로 같은 카드인지 가린다.
 * alertId 가 null 이면 카드를 비운다.
 */
export function useActionCards(
  alertId: number | null,
  cards: readonly ActionCardStep[],
): ActionCardProgress & { setDone(index: number, done: boolean): void } {
  const list = alertId === null ? EMPTY : cards
  const key = `${alertId}\u0000${list.map((card) => card.text).join('\u0001')}`
  const [state, setState] = useState<{ key: string; done: ReadonlySet<number> }>(
    { key, done: new Set() },
  )
  const done = state.key === key ? state.done : EMPTY_SET

  const progress = useMemo(() => actionCardProgress(list, done), [key, done]) // eslint-disable-line react-hooks/exhaustive-deps

  const setDone = (index: number, value: boolean) => {
    if (!Number.isInteger(index) || index < 0 || index >= list.length) return
    const next = new Set(done)
    if (value) next.add(index)
    else next.delete(index)
    setState({ key, done: next })
  }

  return { ...progress, setDone }
}

const EMPTY_SET: ReadonlySet<number> = new Set()
