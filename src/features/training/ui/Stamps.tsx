import { Icon } from '@/shared/ui/Icon'

type StampsProps = {
  /** 찍힌 도장 수 */
  filled: number
  /** 도장 칸 수(배지까지 필요한 레슨 수) */
  total: number
  size?: 'md' | 'sm'
  /** 카드 링크 이름에 이미 들어 있으면 화면 읽기 프로그램에서 숨긴다 */
  decorative?: boolean
  /** 방금 찍힌 도장 칸(0부터). 이 칸만 쾅 찍히는 효과를 준다 */
  stampedIndex?: number
  className?: string
}

/** 배지까지의 도장 칸. 레슨을 끝낼 때마다 하나씩 찍힌다(TRAIN-03). */
export function Stamps({
  filled,
  total,
  size = 'md',
  decorative = false,
  stampedIndex,
  className,
}: StampsProps) {
  const dot = size === 'md' ? 'size-5.5' : 'size-4.5'
  return (
    <span
      {...(decorative
        ? { 'aria-hidden': true }
        : { role: 'img', 'aria-label': `도장 ${total}칸 중 ${filled}칸` })}
      className={['flex gap-1.5', className].filter(Boolean).join(' ')}
    >
      {Array.from({ length: total }, (_, i) =>
        i < filled ? (
          <span
            key={i}
            data-stamped={i === stampedIndex || undefined}
            className={`relative flex ${dot} items-center justify-center rounded-full bg-primary text-surface ${
              i === stampedIndex
                ? 'animate-stamp motion-reduce:animate-none'
                : ''
            }`}
          >
            <Icon name="check" size={size === 'md' ? 13 : 11} />
            {i === stampedIndex ? (
              <span
                aria-hidden
                className="absolute inset-0 animate-stamp-ring rounded-full opacity-0 ring-2 ring-primary motion-reduce:hidden"
              />
            ) : null}
          </span>
        ) : (
          <span
            key={i}
            className={`${dot} rounded-full border-2 border-dashed border-border bg-surface`}
          />
        ),
      )}
    </span>
  )
}
