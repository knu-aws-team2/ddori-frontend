import { alertMessages } from '@/features/child-alerts/messages'
import type { useActionCards } from '@/features/child-alerts/use-action-cards'
import { StepCard } from '@/shared/ui/StepCard'

type Props = {
  /** useActionCards 결과. K-02 에서 K-03 으로 바뀌어도 진행 상태가 남도록 부모가 들고 있다. */
  progress: ReturnType<typeof useActionCards>
}

/**
 * "따라 해요" 행동 카드(K-02, K-03). ALERT-03 처럼 한 번에 한 단계씩 보여 준다(#157).
 * 한 카드는 완료 모양으로 남고, 지금 할 카드 하나만 기본 모양으로 그린다. 뒤 카드는 남은 수로만 알린다.
 * 체크하면 바로 아래에 다음 카드가 올라오고, 한 카드를 다시 누르면 그 카드부터 뒤를 모두 되돌린다.
 */
export function FollowSteps({ progress }: Props) {
  if (progress.total === 0) return null
  // 완료는 늘 앞에서부터 이어지므로(지금 카드만 누를 수 있음) 지금 카드까지 보이면 된다. 다 했으면 전부
  const shown =
    progress.current === null ? progress.total : progress.current + 1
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
      <ol className="flex flex-col gap-3">
        {progress.items.slice(0, shown).map((item, index) => (
          <li
            key={`${item.number}-${item.text}`}
            // 처음 그릴 때의 첫 카드는 그대로 두고, 체크해서 새로 올라온 카드만 움직인다
            className={
              index > 0
                ? 'animate-help-in motion-reduce:animate-none'
                : undefined
            }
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
      {/* 단계가 바뀔 때 화면 읽기 프로그램이 남은 수나 칭찬을 읽는다 */}
      <p role="status" className="text-center text-body-sm text-ink-muted">
        {progress.allDone
          ? alertMessages.followAllDone
          : remaining > 0
            ? alertMessages.followRemaining(remaining)
            : ''}
      </p>
    </section>
  )
}
