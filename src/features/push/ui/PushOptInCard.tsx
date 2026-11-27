import { pushMessages } from '@/features/push/messages'
import { usePushOptIn } from '@/features/push/use-push-opt-in'
import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'

type Props = {
  role: 'CHILD' | 'GUARDIAN'
  placement: 'home' | 'settings'
}

/** 재난 알림 받기. 이유를 먼저 보여 주고, 사용자가 버튼을 눌렀을 때만 알림 권한을 묻는다. */
export function PushOptInCard({ role, placement }: Props) {
  const { state, enable, retry } = usePushOptIn()
  const child = role === 'CHILD'
  const copy = child ? pushMessages.child : pushMessages.guardian

  if (state === 'granted' && placement === 'home') return null
  if (state === 'unsupported' && child) return null

  const headingId = `push-opt-in-${placement}`
  let text: string
  let live = false
  switch (state) {
    case 'prompt':
    case 'subscribing':
      text = copy.prompt
      break
    case 'granted':
      text = copy.granted
      break
    case 'unsupported':
      text = copy.unsupported
      break
    case 'done':
      text = copy.done
      live = true
      break
    case 'denied':
      text = copy.denied
      live = true
      break
    case 'ios-browser':
      text = copy.iosBrowser
      live = true
      break
    case 'unavailable':
      text = copy.unavailable
      live = true
      break
    case 'error':
      text = copy.error
      live = true
      break
  }

  const color = child ? 'green' : 'pink'
  let action = null
  if (state === 'prompt' || state === 'subscribing') {
    const busy = state === 'subscribing'
    action = (
      <Button
        color={color}
        size="S"
        disabled={busy}
        aria-busy={busy || undefined}
        onClick={enable}
      >
        {busy ? pushMessages.enabling : pushMessages.enable}
      </Button>
    )
  } else if (state === 'unavailable' || state === 'error') {
    action = (
      <Button color={color} size="S" onClick={retry}>
        {pushMessages.retry}
      </Button>
    )
  }

  return (
    <section
      aria-labelledby={headingId}
      className={`flex flex-col gap-3 rounded-card p-4 ${
        child ? 'bg-primary-subtle' : 'bg-guardian-soft'
      }`}
    >
      <div className="flex items-center gap-3">
        <span
          className={`flex size-11 shrink-0 items-center justify-center rounded-sm ${
            child
              ? 'bg-primary-soft text-primary-strong'
              : 'bg-guardian-muted text-guardian-strong'
          }`}
        >
          <Icon name="bell" />
        </span>
        <div className="flex min-w-0 flex-col">
          <h2 id={headingId} className="font-display text-card-title text-ink">
            {pushMessages.title}
          </h2>
          <p
            role={live ? 'status' : undefined}
            className={
              placement === 'settings'
                ? 'text-meta text-ink-muted'
                : 'text-body-sm text-ink'
            }
          >
            {text}
          </p>
        </div>
      </div>
      {action}
    </section>
  )
}
