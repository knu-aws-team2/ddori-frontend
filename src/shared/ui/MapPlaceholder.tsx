import { Icon } from '@/shared/ui/Icon'

type MapPlaceholderProps = {
  /** 스크린 리더에 읽어 줄 지도 설명. 넘기면 role="img" 로 노출되고, 없으면 장식으로 숨긴다 */
  label?: string
  /** 핀 위치(퍼센트). 기본은 가운데(50, 50) */
  pin?: { x: number; y: number }
  className?: string
}

const DEFAULT_PIN = { x: 50, y: 50 }

/**
 * Figma placeholder/지도(52:462).
 * 민트-하늘 그라디언트 위에 30px 격자와 빨간 위치 핀을 그린다.
 * 높이 150px, 폭은 부모 폭 전체다.
 */
export function MapPlaceholder({
  label,
  pin = DEFAULT_PIN,
  className,
}: MapPlaceholderProps) {
  return (
    <div
      {...(label
        ? { role: 'img', 'aria-label': label }
        : { 'aria-hidden': true })}
      className={[
        'relative h-37.5 w-full overflow-hidden rounded-md bg-gradient-to-r from-map-from to-map-to',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            'linear-gradient(to right, var(--color-surface) 3px, transparent 3px), linear-gradient(to bottom, var(--color-surface) 3px, transparent 3px)',
          backgroundSize: '30px 30px',
          backgroundPosition: '30px 30px',
        }}
      />
      <span
        aria-hidden
        data-map-pin
        className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-danger p-2.25 text-surface"
        style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
      >
        <Icon name="pin" size={22} />
      </span>
    </div>
  )
}
