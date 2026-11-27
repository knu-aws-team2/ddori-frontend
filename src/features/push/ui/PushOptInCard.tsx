import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { pushMessages } from '@/features/push/messages'
import { usePushOptIn } from '@/features/push/use-push-opt-in'
import { Button } from '@/shared/ui/Button'
import { CardHeading } from '@/shared/ui/CardHeading'

// 홈에서 알림을 켜면 결과 문장을 잠깐 보여 준 뒤 카드를 접어 없앤다.
// COLLAPSE_MS 는 styles.css 의 --animate-collapse 길이와 같다.
export const DONE_HOLD_MS = 2500
const COLLAPSE_MS = 360

type Props = {
  role: 'CHILD' | 'GUARDIAN'
  placement: 'home' | 'settings'
}

/** 재난 알림 받기. 이유를 먼저 보여 주고, 사용자가 버튼을 눌렀을 때만 알림 권한을 묻는다. */
export function PushOptInCard({ role, placement }: Props) {
  const { state, installed, samsungBrowser, enable, retry } = usePushOptIn()
  const statusRef = useRef<HTMLParagraphElement>(null)
  const buttonFocused = useRef(false)
  const hasAction =
    state === 'prompt' ||
    state === 'subscribing' ||
    state === 'unavailable' ||
    state === 'error'
  // 누를 때 포커스가 있던 버튼이 사라지면 결과 문장으로 포커스를 옮긴다.
  // 비활성화될 때 blur 를 내는 브라우저가 있어 blur 대신 누른 순간을 기록하고,
  // 그 사이 다른 곳으로 포커스를 옮겼으면 가져오지 않는다.
  useEffect(() => {
    if (hasAction || !buttonFocused.current) return
    buttonFocused.current = false
    const active = document.activeElement
    if (active && active !== document.body) return
    statusRef.current?.focus()
  }, [hasAction])
  const [phase, setPhase] = useState<'shown' | 'leaving' | 'gone'>('shown')
  const collapses = placement === 'home' && state === 'done'
  useEffect(() => {
    if (!collapses) return
    const leave = setTimeout(() => setPhase('leaving'), DONE_HOLD_MS)
    const gone = setTimeout(() => setPhase('gone'), DONE_HOLD_MS + COLLAPSE_MS)
    return () => {
      clearTimeout(leave)
      clearTimeout(gone)
    }
  }, [collapses])
  const child = role === 'CHILD'
  const copy = child ? pushMessages.child : pushMessages.guardian

  // 접힌 뒤에 권한이 꺼지는 등 done 이 아니게 되면 다시 보여 준다.
  const collapsed = state === 'done' ? phase : 'shown'
  if (collapsed === 'gone') return null
  if (state === 'granted' && placement === 'home') return null

  const headingId = `push-opt-in-${placement}`
  let text: string
  let live = false
  switch (state) {
    case 'prompt':
    case 'subscribing':
      // 삼성 인터넷은 누르기 전에 크롬 설치를 먼저 안내한다. 눌러 볼 수는 있다.
      text = samsungBrowser ? copy.samsungBrowser : copy.prompt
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
      text = installed ? copy.deniedApp : copy.deniedBrowser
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
      text = samsungBrowser ? copy.samsungBrowser : copy.error
      live = true
      break
  }

  // 아이 카드에서 알림이 오지 않는 상태면 어른이 할 일을 한 줄 더 보여 준다.
  let adultHint: string | null = null
  if (child) {
    const adult = pushMessages.child.adult
    if (state === 'denied')
      adultHint = installed ? adult.deniedApp : adult.deniedBrowser
    else if (state === 'ios-browser') adultHint = adult.iosBrowser
    else if (state === 'unsupported') adultHint = adult.unsupported
  }

  const press =
    (handler: () => void) => (event: MouseEvent<HTMLButtonElement>) => {
      buttonFocused.current = document.activeElement === event.currentTarget
      handler()
    }
  // 아이는 어디서든 text-body-sm. 보호자는 설정에서만 text-meta 로 줄인다.
  const textClass =
    placement === 'settings' && !child
      ? 'text-meta break-keep text-ink' // ink-muted 는 분홍 배경에서 4.38:1 이라 본문 기준 미달
      : 'text-body-sm break-keep text-ink'
  const color = child ? 'green' : 'pink'
  // 모양만 봐도 알림이 오는지 알 수 있게 상태마다 아이콘을 바꾼다.
  // 켬은 역할 색의 체크, 알림이 오지 않으면 응답 대기와 같은 노란 경고. 빨강은 긴급에만 쓴다.
  const on = state === 'done' || state === 'granted'
  const off = !on && state !== 'prompt' && state !== 'subscribing'
  let action = null
  if (state === 'prompt' || state === 'subscribing') {
    const busy = state === 'subscribing'
    action = (
      <Button
        color={color}
        size="S"
        disabled={busy}
        aria-busy={busy || undefined}
        onClick={press(enable)}
      >
        {busy ? pushMessages.enabling : pushMessages.enable}
      </Button>
    )
  } else if (state === 'unavailable' || state === 'error') {
    action = (
      <Button color={color} size="S" onClick={press(retry)}>
        {pushMessages.retry}
      </Button>
    )
  }

  return (
    // 접을 때 높이를 0 으로 줄이고, 부모 flex 의 gap-3(12px)도 음수 margin 으로 같이 줄여
    // 카드가 사라지는 순간 아래 내용이 튀지 않게 한다.
    <div
      className={`grid grid-rows-[1fr] ${
        collapsed === 'leaving'
          ? 'animate-collapse motion-reduce:animate-none'
          : ''
      }`}
    >
      <div className="min-h-0 overflow-hidden">
        <section
          aria-labelledby={headingId}
          className={`flex flex-col gap-3 rounded-card p-4 ${
            child ? 'bg-primary-subtle' : 'bg-guardian-soft'
          }`}
        >
          <CardHeading
            id={headingId}
            icon={off ? 'warning' : on ? 'check' : 'bell'}
            title={pushMessages.title}
            tone={off ? 'warning' : child ? 'child' : 'guardian'}
          >
            {!live && <p className={textClass}>{text}</p>}
            {/* 상태 문장이 나타나는 순간 읽히도록 모든 상태에서 붙여 둔다. */}
            <p
              ref={statusRef}
              role="status"
              tabIndex={-1}
              className={`${textClass} empty:sr-only focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink`}
            >
              {live ? text : null}
            </p>
            {adultHint && (
              <p className="mt-1 text-meta break-keep text-ink">{adultHint}</p>
            )}
          </CardHeading>
          {action}
        </section>
      </div>
    </div>
  )
}
