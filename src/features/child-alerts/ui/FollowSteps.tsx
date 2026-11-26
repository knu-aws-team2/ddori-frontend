import { alertMessages } from '@/features/child-alerts/messages'
import type { useActionCards } from '@/features/child-alerts/use-action-cards'
import { StepCard } from '@/shared/ui/StepCard'

type Props = {
  /** useActionCards 결과. K-02 에서 K-03 으로 바뀌어도 진행 상태가 남도록 부모가 들고 있다. */
  progress: ReturnType<typeof useActionCards>
}

/** "따라 해요" 행동 카드 목록(K-02, K-03). 누르면 완료가 되고, 다시 누르면 되돌린다. */
export function FollowSteps({ progress }: Props) {
  if (progress.total === 0) return null
  return (
    <section aria-labelledby="follow-heading" className="flex flex-col gap-3">
      <h2
        id="follow-heading"
        className="px-2 pt-3 pb-1 font-display text-section text-ink"
      >
        {alertMessages.followHeading}
      </h2>
      <ol className="flex flex-col gap-3">
        {progress.items.map((item, index) => (
          <li key={`${item.number}-${item.text}`}>
            <StepCard
              step={item.number}
              done={item.done}
              onDoneChange={(done) => progress.setDone(index, done)}
            >
              {item.text}
            </StepCard>
          </li>
        ))}
      </ol>
      <p role="status" className="text-center text-body-sm text-ink-muted">
        {progress.allDone ? alertMessages.followAllDone : ''}
      </p>
    </section>
  )
}
