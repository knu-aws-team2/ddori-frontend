import { useCallback, useMemo, useState } from 'react'
import type { ActionCardStep } from '@/entities/alert/action-cards'
import {
  actionCardProgress,
  type ActionCardProgress,
} from '@/features/child-alerts/action-card-progress'

const EMPTY: readonly ActionCardStep[] = []
const EMPTY_SET: ReadonlySet<number> = new Set()

/**
 * 카드를 어디까지 했는지(화면 안 상태). 알림이나 카드 글이 바뀌면 처음부터 다시 한다.
 * 한 번 떠난 알림이나 글로 돌아와도 이전 체크는 되살아나지 않는다.
 * cards 는 매 렌더 새 배열일 수 있어 정체성이 아니라 글로 같은 카드인지 가린다.
 * alertId 가 null 이면 카드를 비운다.
 */
export function useActionCards(
  alertId: number | null,
  cards: readonly ActionCardStep[],
): ActionCardProgress & { setDone(index: number, done: boolean): void } {
  const list = alertId === null ? EMPTY : cards
  const key = `${alertId}\u0000${list.map((card) => card.text).join('\u0001')}`
  const total = list.length
  const [state, setState] = useState<{
    key: string
    done: ReadonlySet<number>
  }>({ key, done: EMPTY_SET })
  if (state.key !== key) setState({ key, done: EMPTY_SET })
  const done = state.key === key ? state.done : EMPTY_SET

  const progress = useMemo(
    () => actionCardProgress(list, done),
    // list 는 key 와 같은 내용이라 key 로 갈음한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, done],
  )

  const setDone = useCallback(
    (index: number, value: boolean) => {
      if (!Number.isInteger(index) || index < 0 || index >= total) return
      setState((prev) => {
        const next = new Set(prev.key === key ? prev.done : EMPTY_SET)
        if (value) next.add(index)
        else next.delete(index)
        return { key, done: next }
      })
    },
    [key, total],
  )

  return { ...progress, setDone }
}
