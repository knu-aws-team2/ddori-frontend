import { useState } from 'react'
import type { AlertScreen } from '@/features/child-alerts/alert-screen'
import type { ReplyView } from '@/features/child-alerts/reply-view'

// K-03 119 버튼과 위치 카드가 올라오는 움직임(#127).

type Seen = {
  alertId: number | null
  screen: AlertScreen | null
  /** 이 렌더에서 "도와줘요"를 보내는 중이었는지. */
  sendingHelp: boolean
  /** 이 화면에서 도와줘요를 보내 K-02 에서 K-03 으로 바뀌었는지. */
  entered: boolean
}

/**
 * 이 화면에서 "도와줘요"를 보내 K-02 에서 K-03 으로 막 바뀌었으면 true. K-03 에 있는 동안 true 로 남아
 * 위치 문구가 바뀌어 다시 그려도 움직임이 끊기거나 다시 시작하지 않는다.
 * 저장된 도와줘요로 다시 열었거나, 상세를 늦게 불러와 저장된 응답을 알게 된 것이거나,
 * 다른 알림(alertId)으로 바뀌었으면 false 다.
 * 이전 렌더의 값은 state 로 들고 렌더 중에 비교한다(effect 를 쓰면 한 프레임 늦어 버튼이 먼저 보인다).
 */
export function useHelpEntered(
  alertId: number | null,
  screen: AlertScreen | null,
  view: ReplyView,
): boolean {
  const sendingHelp = view.kind === 'saving' && view.status === 'HELP'
  const [seen, setSeen] = useState<Seen>({
    alertId,
    screen,
    sendingHelp,
    entered: false,
  })
  if (
    seen.alertId !== alertId ||
    seen.screen !== screen ||
    seen.sendingHelp !== sendingHelp
  ) {
    const entered =
      seen.alertId !== alertId
        ? false
        : seen.screen === screen
          ? seen.entered
          : seen.screen === 'alert' && screen === 'help' && seen.sendingHelp
    setSeen({ alertId, screen, sendingHelp, entered })
    return entered
  }
  return seen.entered
}
