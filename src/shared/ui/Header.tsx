import type { ReactNode } from 'react'
import profileChild from '@/shared/assets/characters/profile-child.png'
import profileGuardian from '@/shared/assets/characters/profile-guardian.png'
import { Icon } from '@/shared/ui/Icon'

export type HeaderRole = 'child' | 'guardian'

type HeaderProps = {
  /** 아이(초록 원, 안전모 꼬마) 또는 보호자(분홍 원, 앞치마 보호자) */
  role: HeaderRole
  /** 이름. 예: 김민우 */
  name: string
  /**
   * 이름 아래 배지. 아이는 레벨(LV3 대원), 보호자는 관계(김민우 보호자).
   * 문자열이면 기본 배지 모양으로 감싸고, 요소를 넘기면 그대로 그린다. 넘기지 않으면 숨긴다.
   */
  badge?: ReactNode
  /** 가운데 칸(Figma Frame 10). Figma에서는 빈 칸이다 */
  children?: ReactNode
  /** 알림(종) 버튼을 눌렀을 때. 동작은 나중에 붙인다 */
  onBellClick?: () => void
  className?: string
}

const profile = {
  child: {
    circle: 'bg-primary',
    image: profileChild,
    // Figma 63:2031: 70×77, 원 기준 왼쪽 -5px
    imageClass: 'top-0 -left-1.25 h-19.25 w-17.5',
  },
  guardian: {
    circle: 'bg-guardian',
    image: profileGuardian,
    // Figma 63:2043: 74×74, 원 기준 왼쪽 -7px, 위 -3px
    imageClass: '-top-0.75 -left-1.75 size-18.5',
  },
} as const

/**
 * Figma Header/아이(67:500), Header/보호자(67:501).
 * 높이 80px, 폭은 부모 폭 전체(콘텐츠 폭 342px).
 */
export function Header({
  role,
  name,
  badge,
  children,
  onBellClick,
  className,
}: HeaderProps) {
  const p = profile[role]
  return (
    <header
      data-role={role}
      className={['flex h-20 items-center gap-2.5 py-2.5', className]
        .filter(Boolean)
        .join(' ')}
    >
      <span
        className={`relative size-15 shrink-0 overflow-hidden rounded-full ${p.circle}`}
      >
        <img
          src={p.image}
          alt=""
          className={`absolute max-w-none object-cover ${p.imageClass}`}
        />
      </span>

      <div className="flex shrink-0 flex-col items-start py-px">
        <p className="font-display text-heading text-ink">{name}</p>
        {typeof badge === 'string' ? (
          <p className="rounded-full bg-info-soft px-2.5 text-caption leading-relaxed font-bold text-info">
            {badge}
          </p>
        ) : (
          (badge ?? null)
        )}
      </div>

      <div className="h-13 min-w-0 flex-1">{children}</div>

      <button
        type="button"
        aria-label="알림"
        onClick={onBellClick}
        className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:translate-y-px"
      >
        <Icon name="bell" className="text-surface" />
      </button>
    </header>
  )
}
