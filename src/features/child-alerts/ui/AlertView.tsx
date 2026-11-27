import {
  alertScreenOf,
  savedReplyOf,
} from '@/features/child-alerts/alert-screen'
import { useHelpEntered } from '@/features/child-alerts/help-motion'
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

const HELP_IN = 'animate-help-in motion-reduce:animate-none'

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
  const { view } = reply
  const screen = alert ? alertScreenOf(view, savedReplyOf(alert)) : null
  const helpEntered = useHelpEntered(alertId, screen, view)
  if (!alert) return null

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
          {/* 도와줘요를 보낸 순간에만 바뀐 두 칸이 차례로 올라온다(#127). opacity, transform 만 움직여 바로 누를 수 있다 */}
          <ResponseButton
            kind="call119"
            className={helpEntered ? HELP_IN : undefined}
          />
          <HelpLocationCard
            view={view}
            onRetryLocation={reply.retryLocation}
            className={helpEntered ? HELP_IN : undefined}
            style={helpEntered ? { animationDelay: '60ms' } : undefined}
          />
        </>
      )}

      {/* 원래 문자 카드는 응답 영역 뒤에 둔다. 앞에 두면 낮은 화면에서 응답 버튼이 탭바에 가린다(#154) */}
      {alert.originalMessage && (
        <OriginalMessageCard
          message={alert.originalMessage}
          terms={alert.terms ?? []}
        />
      )}

      {/*
       * 쉬운 말 변환 안내. 응답 버튼보다 앞에 두면 버튼이 한 줄 밀려서 원래 문자 카드 다음에 둔다.
       * 스크린 리더가 바뀐 문장을 읽도록 늘 그려 두고, 글이 없을 때는 sr-only 로 자리(gap)를 차지하지 않는다.
       */}
      <p
        role="status"
        className="text-center text-meta text-ink-muted empty:sr-only"
      >
        {conversionMessage(conversion)}
      </p>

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
