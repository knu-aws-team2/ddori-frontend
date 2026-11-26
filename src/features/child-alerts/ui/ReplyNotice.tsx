import { alertMessages } from '@/features/child-alerts/messages'
import {
  replyViewMessage,
  type ReplyView,
} from '@/features/child-alerts/reply-view'
import { Button } from '@/shared/ui/Button'

type Props = {
  view: ReplyView
  onRetry: () => void
}

/**
 * 응답을 보내는 중이거나 못 보냈을 때의 안내. 저장된 뒤의 안내는 각 화면(K-03, K-04)이 보여 준다.
 * 보내는 중은 role="status", 못 보냄은 role="alert" 로 읽어 준다.
 */
export function ReplyNotice({ view, onRetry }: Props) {
  const sending = view.kind === 'saving' ? replyViewMessage(view) : null
  return (
    <>
      <p role="status" className="text-center text-body-sm text-ink-muted">
        {sending ?? ''}
      </p>
      {view.kind === 'error' && (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 rounded-card bg-danger-subtle p-4 text-center text-body-sm font-medium text-ink"
        >
          <p>{replyViewMessage(view)}</p>
          {view.canRetry && (
            <Button size="S" color="white" onClick={onRetry}>
              {alertMessages.replyRetry}
            </Button>
          )}
        </div>
      )}
    </>
  )
}
