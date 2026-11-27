import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ActionCardStep } from '@/entities/alert/action-cards'
import { useActionCards } from '@/features/child-alerts/use-action-cards'

const make = (...texts: string[]): ActionCardStep[] =>
  texts.map((text, i) => ({ step: i + 1, text }))

type Props = { alertId: number | null; cards: ActionCardStep[] }

function setup(initial: Props) {
  return renderHook(
    ({ alertId, cards }: Props) => useActionCards(alertId, cards),
    {
      initialProps: initial,
    },
  )
}

describe('useActionCards', () => {
  it('같은 알림과 같은 글이면 새 배열로 다시 그려도 체크가 남는다', () => {
    const { result, rerender } = setup({
      alertId: 1,
      cards: make('a', 'b', 'c'),
    })
    act(() => result.current.setDone(0, true))
    rerender({ alertId: 1, cards: make('a', 'b', 'c') })
    expect(result.current.doneCount).toBe(1)
    expect(result.current.current).toBe(1)
  })

  it('알림이 바뀌면 전부 미완료다', () => {
    const { result, rerender } = setup({ alertId: 1, cards: make('a', 'b') })
    act(() => result.current.setDone(0, true))
    rerender({ alertId: 2, cards: make('a', 'b') })
    expect(result.current.doneCount).toBe(0)
  })

  it('같은 알림에서 글이 바뀌면 전부 미완료다', () => {
    const { result, rerender } = setup({ alertId: 1, cards: make('a', 'b') })
    act(() => result.current.setDone(0, true))
    rerender({ alertId: 1, cards: make('a', 'x') })
    expect(result.current.doneCount).toBe(0)
  })

  it('빈 배열에서 3장이 되면 전부 미완료이고 현재는 0 이다', () => {
    const { result, rerender } = setup({ alertId: 1, cards: [] })
    rerender({ alertId: 1, cards: make('a', 'b', 'c') })
    expect(result.current.doneCount).toBe(0)
    expect(result.current.current).toBe(0)
  })

  it('alertId 가 null 이면 비운다', () => {
    const { result } = setup({ alertId: null, cards: make('a', 'b') })
    expect(result.current.total).toBe(0)
    expect(result.current.current).toBeNull()
  })

  it('범위 밖 setDone 은 무시한다', () => {
    const { result } = setup({ alertId: 1, cards: make('a', 'b') })
    act(() => result.current.setDone(9, true))
    expect(result.current.doneCount).toBe(0)
  })

  it('체크를 풀면 현재가 되돌아간다', () => {
    const { result } = setup({ alertId: 1, cards: make('a', 'b') })
    act(() => result.current.setDone(0, true))
    expect(result.current.current).toBe(1)
    act(() => result.current.setDone(0, false))
    expect(result.current.current).toBe(0)
  })

  it('매 렌더 새 배열을 넘겨도 렌더가 폭주하지 않는다', () => {
    let renders = 0
    const { result } = renderHook(() => {
      renders += 1
      return useActionCards(1, make('a', 'b', 'c'))
    })
    act(() => result.current.setDone(0, true))
    expect(renders).toBeLessThanOrEqual(3)
    expect(result.current.doneCount).toBe(1)
  })

  it('알림을 오가도 이전 체크가 되살아나지 않는다', () => {
    const { result, rerender } = setup({ alertId: 1, cards: make('a', 'b') })
    act(() => result.current.setDone(0, true))
    rerender({ alertId: 2, cards: make('a', 'b') })
    rerender({ alertId: 1, cards: make('a', 'b') })
    expect(result.current.doneCount).toBe(0)
  })

  it('글이 a, x, a 로 바뀌어도 체크가 되살아나지 않는다', () => {
    const { result, rerender } = setup({ alertId: 1, cards: make('a', 'b') })
    act(() => result.current.setDone(0, true))
    rerender({ alertId: 1, cards: make('x', 'b') })
    rerender({ alertId: 1, cards: make('a', 'b') })
    expect(result.current.doneCount).toBe(0)
  })

  it('키가 바뀐 뒤 setDone 은 빈 상태에서 시작한다', () => {
    const { result, rerender } = setup({ alertId: 1, cards: make('a', 'b') })
    act(() => result.current.setDone(0, true))
    rerender({ alertId: 2, cards: make('a', 'b') })
    act(() => result.current.setDone(1, true))
    expect(result.current.doneCount).toBe(1)
    expect(result.current.items[0].done).toBe(false)
  })

  it('한 번의 act 에서 두 번 체크해도 둘 다 남는다', () => {
    const { result } = setup({ alertId: 1, cards: make('a', 'b') })
    act(() => {
      result.current.setDone(0, true)
      result.current.setDone(1, true)
    })
    expect(result.current.doneCount).toBe(2)
  })

  it('setDone 은 같은 글의 새 배열로 다시 그려도 그대로다', () => {
    const { result, rerender } = setup({ alertId: 1, cards: make('a', 'b') })
    const first = result.current.setDone
    rerender({ alertId: 1, cards: make('a', 'b') })
    expect(result.current.setDone).toBe(first)
  })
})
