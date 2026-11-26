import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'

/** 불러오지 못했을 때의 안내와 다시 불러오기 버튼. 보호자 화면들이 같이 쓴다. */
export function ProblemBox({
  message,
  retryLabel,
  onRetry,
}: {
  message: string
  retryLabel: string
  onRetry: () => void
}) {
  return (
    <div className="flex flex-col gap-3 rounded-card bg-surface-muted p-4">
      <p className="flex items-center gap-1.5 text-body-sm font-bold">
        <Icon name="warning" size={20} className="text-danger" />
        {message}
      </p>
      <Button color="pink" size="S" onClick={onRetry}>
        {retryLabel}
      </Button>
    </div>
  )
}
