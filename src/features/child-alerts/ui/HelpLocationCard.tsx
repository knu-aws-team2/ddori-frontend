import type { CSSProperties } from 'react'
import { alertMessages } from '@/features/child-alerts/messages'
import type { ReplyView } from '@/features/child-alerts/reply-view'
import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'

type Props = {
  view: ReplyView
  onRetryLocation: () => void
  /** 나타날 때 움직임(#127). */
  className?: string
  style?: CSSProperties
}

/**
 * K-03 "도와줘요" 뒤 안내 카드(Figma 74:2487).
 * Figma 문구는 "위치를 엄마에게 보냈어요!"지만, 관계 정보가 없고 다시 열었을 때는 위치를 보냈는지 알 수 없어서
 * 저장된 뒤에는 "보호자에게 알렸어요!"라고 쓴다. 위치를 찾는 중이거나 못 보냈으면 그 상태를 알린다.
 */
export function HelpLocationCard({
  view,
  onRetryLocation,
  className,
  style,
}: Props) {
  const failed = view.kind === 'helpLocationFailed'
  let text: string = alertMessages.helpSent
  if (view.kind === 'helpLocating') text = alertMessages.helpLocating
  if (failed) text = alertMessages.locationNotSent

  return (
    <section
      style={style}
      className={[
        'flex flex-col gap-3 rounded-card bg-guardian-soft p-4',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex items-center gap-3">
        <span className="flex shrink-0 items-center justify-center rounded-sm bg-guardian-muted p-2.5 text-ink">
          <Icon name="send" />
        </span>
        <p
          role="status"
          className="min-w-0 flex-1 font-display text-card-title whitespace-pre-line text-ink"
        >
          {text}
        </p>
      </div>
      {failed && (
        <Button size="S" color="white" onClick={onRetryLocation}>
          {alertMessages.locationRetry}
        </Button>
      )}
    </section>
  )
}
