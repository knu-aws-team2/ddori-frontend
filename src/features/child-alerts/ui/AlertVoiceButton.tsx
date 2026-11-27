import { alertMessages } from '@/features/child-alerts/messages'
import { useAlertVoice } from '@/features/child-alerts/use-alert-voice'
import { Icon } from '@/shared/ui/Icon'

/** K-02, K-03 빨강 카드 왼쪽 위의 스피커 버튼. 쉬운 말 문장을 소리로 읽어 준다. */
export function AlertVoiceButton({
  alertId,
  text,
}: {
  alertId: number
  text: string
}) {
  const { state, press } = useAlertVoice(alertId, text)
  if (state === 'hidden') return null

  const labels = {
    listen: alertMessages.voiceListen,
    replay: alertMessages.voiceReplay,
    playing: alertMessages.voicePlaying,
    preparing: alertMessages.voicePreparing,
  }
  const busy = state === 'playing' || state === 'preparing'
  return (
    <button
      type="button"
      aria-label={labels[state]}
      onClick={press}
      className="flex size-11 items-center justify-start pl-2 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      <Icon
        name="speaker"
        size={24}
        className={
          busy ? 'animate-pulse motion-reduce:animate-none' : undefined
        }
      />
    </button>
  )
}
