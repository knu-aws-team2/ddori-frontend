import {
  alertScreenOf,
  savedReplyOf,
} from '@/features/child-alerts/alert-screen'
import { alertMessages } from '@/features/child-alerts/messages'
import { AlertHero } from '@/features/child-alerts/ui/AlertHero'
import { FollowSteps } from '@/features/child-alerts/ui/FollowSteps'
import { HelpLocationCard } from '@/features/child-alerts/ui/HelpLocationCard'
import { OriginalMessageCard } from '@/features/child-alerts/ui/OriginalMessageCard'
import { ReplyNotice } from '@/features/child-alerts/ui/ReplyNotice'
import { SafeDone } from '@/features/child-alerts/ui/SafeDone'
import { useActionCards } from '@/features/child-alerts/use-action-cards'
import type { useCurrentChildAlert } from '@/features/child-alerts/use-current-child-alert'
import { Button } from '@/shared/ui/Button'
import { ResponseButton } from '@/shared/ui/ResponseButton'

type Current = ReturnType<typeof useCurrentChildAlert>

type Props = Pick<Current, 'alert' | 'actionCards' | 'conversion' | 'reply'> & {
  onDismiss: () => void
}

function conversionMessage(conversion: Current['conversion']): string {
  if (conversion.justConverted) return alertMessages.converted
  if (!conversion.converting) return ''
  return conversion.gaveUp
    ? alertMessages.convertingGaveUp
    : alertMessages.converting
}

/**
 * /child 알림 화면. 응답 상태에 따라 K-02(알림), K-03(도와줘요 뒤), K-04(괜찮아요 뒤)를 고른다.
 * 행동 카드 진행 상태는 K-02 에서 K-03 으로 바뀌어도 남도록 여기서 들고 있다.
 */
export function AlertView({
  alert,
  actionCards,
  conversion,
  reply,
  onDismiss,
}: Props) {
  const alertId = alert?.id ?? null
  const progress = useActionCards(alertId, actionCards)
  if (!alert) return null

  const { view } = reply
  const screen = alertScreenOf(view, savedReplyOf(alert))

  if (screen === 'safe') {
    return (
      <>
        <SafeDone cards={actionCards} onDismiss={onDismiss} />
        <ReplyNotice view={view} onRetry={reply.retry} />
      </>
    )
  }

  const sendingStatus = view.kind === 'saving' ? view.status : null
  return (
    <>
      <AlertHero alert={alert} />
      <p role="status" className="text-center text-meta text-ink-muted">
        {conversionMessage(conversion)}
      </p>
      {alert.originalMessage && (
        <OriginalMessageCard
          message={alert.originalMessage}
          terms={alert.terms ?? []}
        />
      )}

      {screen === 'alert' ? (
        <div className="flex flex-col gap-3">
          <ResponseButton
            kind="ok"
            pressed={sendingStatus === 'SAFE'}
            onClick={() => reply.press('SAFE')}
          />
          <ResponseButton
            kind="help"
            pressed={sendingStatus === 'HELP'}
            onClick={() => reply.press('HELP')}
          />
          <ReplyNotice view={view} onRetry={reply.retry} />
        </div>
      ) : (
        <>
          <ResponseButton kind="call119" />
          <HelpLocationCard view={view} onRetryLocation={reply.retryLocation} />
        </>
      )}

      <FollowSteps progress={progress} />

      {screen === 'help' && (
        // Figma 에는 없다. 잘못 눌렀거나 상황이 나아졌을 때 "괜찮아요"로 바꿀 수 있게 둔다.
        <div className="flex flex-col gap-3 pt-3">
          <Button
            size="S"
            color="white"
            aria-pressed={sendingStatus === 'SAFE'}
            onClick={() => reply.press('SAFE')}
          >
            {alertMessages.nowSafe}
          </Button>
          <ReplyNotice view={view} onRetry={reply.retry} />
        </div>
      )}

      <p className="px-2 pt-2 text-meta text-ink-muted">
        {alertMessages.notOfficial}
      </p>
    </>
  )
}
