import { alertMessages } from '@/features/child-alerts/messages'
import {
  type AlertVoiceState,
  useAlertVoice,
} from '@/features/child-alerts/use-alert-voice'

// 소리 물결 두 줄의 효과(#160). 읽는 동안 안쪽부터 차례로 나타났다 사라지고, 준비하는 동안 옅게 천천히 깜빡인다.
// 움직임 줄이기 설정이면 멈춘 물결로 보인다(읽는 중은 진하게, 준비 중은 옅게).
function waveClass(state: AlertVoiceState): string {
  if (state === 'playing') {
    return 'animate-voice-wave motion-reduce:animate-none'
  }
  if (state === 'preparing') {
    return 'opacity-40 animate-voice-preparing motion-reduce:animate-none'
  }
  return ''
}

/**
 * K-02, K-03 빨강 카드에서 그림 오른쪽 아래, 쉬운 말 문장 바로 위의 스피커 버튼. 그 문장을 소리로 읽어 준다.
 * 아이콘만 두면 누르는 것인지 알기 어려워서, 아래 턱이 있는 흰 버튼으로 카드에서 떠 보이게 한다(누르면 내려앉음).
 * 물결만 따로 움직이도록 Figma icon/speaker(24px, 선 2px)를 이 자리에 그대로 옮겨 그렸다.
 */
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
  const wave = waveClass(state)
  return (
    <button
      type="button"
      aria-label={labels[state]}
      onClick={press}
      className="flex size-12 cursor-pointer items-center justify-center rounded-full bg-surface text-ink shadow-ledge-voice transition-[translate,box-shadow] duration-100 active:translate-y-0.75 active:shadow-ledge-voice-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink motion-reduce:transition-none"
    >
      <svg
        aria-hidden
        width={24}
        height={24}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M11 5L6 9H2V15H6L11 19V5Z" />
        <path
          data-voice-wave
          className={wave}
          d="M15.54 8.46C16.48 9.4 17 10.67 17 12C17 13.32 16.48 14.59 15.54 15.53"
        />
        <path
          data-voice-wave
          className={wave}
          style={state === 'playing' ? { animationDelay: '200ms' } : undefined}
          d="M19.07 4.93C20.94 6.81 22 9.35 22 12C22 14.65 20.94 17.19 19.07 19.07"
        />
      </svg>
    </button>
  )
}
