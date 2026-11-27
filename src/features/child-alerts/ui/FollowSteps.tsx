import { useEffect, useRef, useState } from 'react'
import { alertMessages } from '@/features/child-alerts/messages'
import type { useActionCards } from '@/features/child-alerts/use-action-cards'
import { StepCard } from '@/shared/ui/StepCard'

type Props = {
  /** useActionCards 결과. K-02 에서 K-03 으로 바뀌어도 진행 상태가 남도록 부모가 들고 있다. */
  progress: ReturnType<typeof useActionCards>
}

/**
 * "따라 해요" 행동 카드(K-02, K-03). ALERT-03 처럼 한 번에 한 단계씩 보여 준다(#157).
 * 한 카드들은 완료 모양으로 남고, 지금 할 카드 하나만 기본 모양으로 그린다. 뒤 카드는 남은 수로만 알린다.
 * 체크하면 바로 아래에 다음 카드가 올라오고, 한 카드를 다시 누르면 그 카드부터 뒤를 모두 되돌린다.
 */
export function FollowSteps({ progress }: Props) {
  // 완료는 늘 앞에서부터 이어지므로(지금 카드만 누를 수 있음) 지금 카드까지 보이면 된다. 다 했으면 전부
  const shown =
    progress.current === null ? progress.total : progress.current + 1
  // 이 칸을 그린 뒤 새로 나온 카드만 올라오게 한다. 괜찮아요 완료(K-04)에 갔다 돌아와 칸이 다시 그려져도
  // 이미 나온 카드는 가만히 있다. 되돌리거나 알림이 바뀌어 보이는 카드가 줄면 기준도 같이 내려간다.
  // 카드가 나중에 도착해 0장에서 늘면(상세를 다시 불러옴, 카드 없는 알림 뒤 새 알림) 처음 그린 것으로 친다
  const [settled, setSettled] = useState(shown)
  if (shown < settled || (settled === 0 && shown > 0)) setSettled(shown)
  // 체크해서 새 카드가 나오면 탭바에 가리지 않게 화면 안으로 올린다. 처음 그릴 때, 카드가 나중에 도착할 때,
  // 되돌릴 때는 움직이지 않는다. 아이가 누르지 않았는데 내려가면 응답 버튼이 화면 위로 밀려난다
  const listRef = useRef<HTMLOListElement>(null)
  const prevShown = useRef(shown)
  useEffect(() => {
    const grew = prevShown.current > 0 && shown > prevShown.current
    prevShown.current = shown
    if (!grew) return
    const el = listRef.current?.children[shown - 1]
    if (!el || typeof el.scrollIntoView !== 'function') return
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'nearest',
    })
  }, [shown])
  if (progress.total === 0) return null
  const remaining = progress.total - shown
  const undoFrom = (index: number) => {
    for (let i = index; i < progress.total; i += 1) progress.setDone(i, false)
  }
  return (
    <section aria-labelledby="follow-heading" className="flex flex-col gap-3">
      <h2
        id="follow-heading"
        className="px-2 pt-3 pb-1 font-display text-section text-ink"
      >
        {alertMessages.followHeading}
      </h2>
      <ol ref={listRef} className="flex flex-col gap-3">
        {progress.items.slice(0, shown).map((item, index) => (
          <li
            key={`${item.number}-${item.text}`}
            className={[
              // 탭바(120px)에 가리지 않게 스크롤해 올 때 아래에 여유를 둔다
              'scroll-mb-[calc(136px+env(safe-area-inset-bottom))]',
              index >= settled && 'animate-help-in motion-reduce:animate-none',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <StepCard
              step={item.number}
              done={item.done}
              onDoneChange={(done) =>
                done ? progress.setDone(index, true) : undoFrom(index)
              }
            >
              {item.text}
            </StepCard>
          </li>
        ))}
      </ol>
      {/* 눌러야 다음이 나온다는 안내와 남은 수. 단계가 바뀔 때 화면 읽기 프로그램이 읽는다 */}
      <p role="status" className="text-center text-body-sm text-ink-muted">
        {progress.allDone ? (
          alertMessages.followAllDone
        ) : (
          <>
            {alertMessages.followHint}
            {remaining > 0 && (
              <>
                {' '}
                <span className="inline-block">
                  {alertMessages.followRemaining(remaining)}
                </span>
              </>
            )}
          </>
        )}
      </p>
    </section>
  )
}
