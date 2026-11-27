import { useEffect, useId, useRef, useState } from 'react'
import { calculateLevelProgress } from '@/entities/child/level-progress'
import { childHomeMessages as m } from '@/pages/child/home-messages'

const RING_RADIUS = 5.5
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

type LevelProgressBubbleProps = {
  /** 레벨 배지 글자. 예: LV.2 꼬마 대원 */
  label: string
  totalPoints: number
  level?: number
}

/**
 * 아이 홈 헤더의 레벨 배지(LV.2 꼬마 대원)와 다음 레벨 진행 지표를 하나로 감싼 버블 버튼.
 * 핵심 기능이 아니라 평상시에는 기존 배지 톤에 자연스럽게 녹이고, 누르면 아래로 말풍선이 열려 남은 포인트를 보여 준다.
 */
export function LevelProgressBubble({
  label,
  totalPoints,
  level,
}: LevelProgressBubbleProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const popoverId = useId()

  const progress = calculateLevelProgress(totalPoints, level)
  const strokeDashoffset =
    RING_CIRCUMFERENCE * (1 - progress.currentPoints / progress.pointsPerLevel)

  useEffect(() => {
    if (!open) return

    function handlePointerDown(event: PointerEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }

    function handleFocusIn(event: FocusEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('focusin', handleFocusIn)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('focusin', handleFocusIn)
    }
  }, [open])

  const nextLine = progress.changesTitle
    ? m.levelNextTitle(progress.nextLevel, progress.nextLevelTitle)
    : m.levelNextLevel(progress.nextLevel, progress.nextLevelTitle)

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={popoverId}
        aria-label={m.levelBubbleLabel(
          label,
          progress.remainingPoints,
          progress.currentPoints,
          progress.pointsPerLevel,
        )}
        onClick={() => setOpen((prev) => !prev)}
        className={[
          // 헤더 세로 높이를 밀지 않으면서 터치 영역은 44px 이상 확보한다.
          'relative inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-caption leading-relaxed font-bold whitespace-nowrap text-info transition motion-reduce:transition-none',
          "before:absolute before:-inset-x-1 before:-inset-y-3 before:content-['']",
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-98 motion-reduce:active:scale-100',
          open
            ? 'border-info/40 bg-info-soft shadow-xs'
            : 'border-info/20 bg-info-soft hover:border-info/35',
        ].join(' ')}
      >
        <span>{label}</span>
        <span aria-hidden="true" className="h-2.5 w-px bg-info/20" />
        <span
          aria-hidden="true"
          className="inline-flex items-center gap-1 font-semibold text-info/80 tabular-nums"
        >
          <svg viewBox="0 0 16 16" className="size-3 shrink-0 -rotate-90">
            <circle
              cx="8"
              cy="8"
              r={RING_RADIUS}
              fill="none"
              strokeWidth="2.4"
              className="stroke-info/25"
            />
            <circle
              cx="8"
              cy="8"
              r={RING_RADIUS}
              fill="none"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={strokeDashoffset}
              className="stroke-info transition-[stroke-dashoffset] duration-300 motion-reduce:transition-none"
            />
          </svg>
          <span>
            {progress.currentPoints}/{progress.pointsPerLevel}
          </span>
          <svg
            viewBox="0 0 12 12"
            fill="none"
            className={[
              'size-2.5 shrink-0 text-info/70 transition-transform duration-200 motion-reduce:transition-none',
              open ? 'rotate-180 text-info' : '',
            ].join(' ')}
          >
            <path
              d="M3 4.5L6 7.5L9 4.5"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </button>

      {open && (
        <div
          id={popoverId}
          role="region"
          aria-label={m.levelPopoverLabel}
          className={[
            'absolute top-full left-1/2 z-20 mt-2 w-52 -translate-x-1/2 rounded-md border border-info/15 bg-surface p-3 shadow-thumb',
            // 열릴 때만 버블 쪽(위 가운데, 꼬리 자리)에서 펼쳐진다.
            // ease-snappy 는 앞 100ms 에 거의 끝나 바로 나타나 보여서 덜 급한 ease-out 으로 300ms 동안 펼친다.
            // -translate-x-1/2 는 translate 속성이라 scale 과 겹치지 않고, 닫힐 때는 조건부 렌더라 바로 사라진다.
            // 움직임 줄이기면 scale 전환을 끄고 옅게만 나타난다.
            'origin-top transition-[opacity,scale] duration-300 ease-out starting:scale-90 starting:opacity-0 motion-reduce:transition-opacity motion-reduce:starting:scale-100',
          ].join(' ')}
        >
          <span
            aria-hidden="true"
            className="absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 border-t border-l border-info/15 bg-surface"
          />
          <p className="text-body-sm font-bold text-ink">
            {m.levelRemaining(progress.remainingPoints)}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <div
              role="progressbar"
              aria-label={m.levelProgressBarLabel}
              aria-valuenow={progress.currentPoints}
              aria-valuemin={0}
              aria-valuemax={progress.pointsPerLevel}
              className="h-2 flex-1 overflow-hidden rounded-full bg-info-soft"
            >
              <div
                className="h-full rounded-full bg-info transition-[width] duration-300 motion-reduce:transition-none"
                style={{ width: `${progress.percent}%` }}
              />
            </div>
            <span className="shrink-0 text-caption font-semibold text-ink-muted tabular-nums">
              {progress.currentPoints}/{progress.pointsPerLevel}P
            </span>
          </div>
          <p className="mt-1.5 text-caption font-medium text-info">
            {nextLine}
          </p>
        </div>
      )}
    </div>
  )
}
