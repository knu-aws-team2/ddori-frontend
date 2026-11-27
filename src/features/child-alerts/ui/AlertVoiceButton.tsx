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
      className="relative flex size-11 items-center justify-start pl-2 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      {/* 평소에는 Figma 처럼 바탕 없는 아이콘. 읽거나 준비하는 동안만 아이콘을 가운데에 둔 흰 원(32px)을 깔아 눌렸다는 것이 보이게 한다. 카드 가장자리에서 4px 띄운다. */}
      {busy && (
        <span
          aria-hidden
          data-voice-busy
          className="absolute top-1.5 left-1 size-8 animate-pulse rounded-full bg-surface motion-reduce:animate-none"
        />
      )}
      <Icon name="speaker" size={24} className="relative" />
    </button>
  )
}
