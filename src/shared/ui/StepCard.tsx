import { useState } from 'react'
import { Icon } from '@/shared/ui/Icon'

type StepCardProps = {
  /** 몇 번째 행동인지. 기본 상태의 원 안에 보인다 */
  step: number
  /** 행동 문구. 아이가 읽기 쉬운 짧은 말로 쓴다 */
  children: string
  /** 처음 완료 상태. 화면이 상태를 관리하지 않을 때 쓴다 */
  defaultDone?: boolean
  /** 넘기면 화면이 완료 상태를 관리한다 (onDoneChange와 같이 쓴다) */
  done?: boolean
  /** 눌러서 완료가 바뀔 때 새 값을 받는다 */
  onDoneChange?: (done: boolean) => void
  className?: string
}

/**
 * Figma Step/행동카드(48:137). 아이가 누르면 완료가 되고, 다시 누르면 기본으로 돌아간다.
 * 완료 여부는 aria-pressed 로 알려 준다. 폭은 부모 폭 전체(콘텐츠 폭 342px).
 */
export function StepCard({
  step,
  children,
  defaultDone = false,
  done: doneProp,
  onDoneChange,
  className,
}: StepCardProps) {
  const [innerDone, setInnerDone] = useState(defaultDone)
  // 눌러서 완료로 바꿨을 때만 체크가 톡 튀어나온다. 처음부터 완료(저장된 진행)면 움직이지 않는다.
  const [popCheck, setPopCheck] = useState(false)
  const done = doneProp ?? innerDone

  function toggle() {
    const next = !done
    setPopCheck(next)
    if (doneProp === undefined) setInnerDone(next)
    onDoneChange?.(next)
  }

  return (
    <button
      type="button"
      aria-pressed={done}
      data-done={done}
      onClick={toggle}
      className={[
        'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg p-3 text-left font-display text-title-sm leading-normal',
        'transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
        done ? 'bg-primary-soft' : 'bg-accent-soft',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span
        aria-hidden
        data-step-circle
        className={`flex size-9.5 shrink-0 items-center justify-center rounded-full transition-colors ${
          done ? 'bg-primary text-surface' : 'bg-accent text-ink'
        }`}
      >
        {done ? (
          <Icon
            name="check"
            size={20}
            className={
              popCheck
                ? 'animate-icon-pop [animation-delay:0ms] motion-reduce:animate-none'
                : undefined
            }
          />
        ) : (
          step
        )}
      </span>
      <span
        className={`min-w-0 flex-1 ${done ? 'text-ink-muted line-through' : 'text-ink'}`}
      >
        {children}
      </span>
    </button>
  )
}
