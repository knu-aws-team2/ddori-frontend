import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'

/** 학습 목록을 못 불러왔거나 오프라인일 때. 다시 불러오기 버튼을 준다. */
export function LoadError({
  offline = false,
  onRetry,
}: {
  offline?: boolean
  onRetry: () => void
}) {
  return (
    <section className="mt-5 flex flex-col items-center rounded-hero bg-surface-muted px-6 py-8 text-center">
      <Icon name="warning" size={32} className="text-ink-muted" />
      <p className="mt-3 font-display text-section text-ink">
        {offline ? '인터넷이 끊겼어요' : '훈련을 불러오지 못했어요'}
      </p>
      <p className="mt-1 text-body-sm text-ink-muted">
        인터넷을 확인하고 다시 눌러 주세요.
      </p>
      <Button className="mt-5" onClick={onRetry}>
        다시 불러오기
      </Button>
    </section>
  )
}
