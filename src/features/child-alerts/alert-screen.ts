import type {
  ChildAlert,
  ChildAlertDetail,
  ReplyStatus,
} from '@/entities/alert/api'
import type { ReplyView } from '@/features/child-alerts/reply-view'

/** /child 알림 화면 셋. K-02 알림, K-03 도와줘요 뒤, K-04 괜찮아요 뒤. */
export type AlertScreen = 'alert' | 'help' | 'safe'

/** 상세를 불러왔으면 서버에 저장된 응답. 목록 값만 있거나 응답하지 않았으면 null. */
export function savedReplyOf(alert: ChildAlert | null): ReplyStatus | null {
  if (!alert || !('myReply' in alert)) return null
  return (alert as ChildAlertDetail).myReply?.status ?? null
}

/**
 * 응답 상태로 화면을 고른다.
 * 보내는 중(saving)이나 못 보냄(error)은 앞서 저장된 응답의 화면에 머문다.
 * 그래서 K-03 에서 "이제 괜찮아요"를 보내는 동안 K-02 로 되돌아가지 않는다.
 */
export function alertScreenOf(
  view: ReplyView,
  saved: ReplyStatus | null,
): AlertScreen {
  switch (view.kind) {
    case 'safe':
      return 'safe'
    case 'help':
    case 'helpLocating':
    case 'helpLocationFailed':
      return 'help'
    case 'error':
      return screenOfSaved(view.saved ?? saved)
    case 'saving':
    case 'none':
      return screenOfSaved(saved)
  }
}

function screenOfSaved(saved: ReplyStatus | null): AlertScreen {
  if (saved === 'HELP') return 'help'
  if (saved === 'SAFE') return 'safe'
  return 'alert'
}
