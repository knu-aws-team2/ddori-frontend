import type { ReactNode } from 'react'
import { NavLink } from 'react-router'
import profileChild from '@/shared/assets/characters/profile-child.png'
import profileGuardian from '@/shared/assets/characters/profile-guardian.png'
import { paths } from '@/shared/lib/paths'
import { Icon } from '@/shared/ui/Icon'

export type HeaderRole = 'child' | 'guardian'

type HeaderProps = {
  /** 아이(초록 원, 안전모 꼬마) 또는 보호자(분홍 원, 앞치마 보호자) */
  role: HeaderRole
  /** 이름. 예: 김민우. 아직 모르면 빈 글자(공백)를 넘기고, 그 자리에 회색 막대를 그린다. */
  name: string
  /**
   * 이름 아래 배지. 아이는 레벨(LV3 대원), 보호자는 관계(김민우 보호자).
   * 문자열이면 기본 배지 모양으로 감싸고, 요소를 넘기면 그대로 그린다.
   * 빈 글자(공백)면 글자 없는 배지 대신 같은 크기의 회색 막대로 자리만 잡는다.
   * 넘기지 않으면 배지를 그리지 않는다(대피소 탭, 재난 알림 화면).
   */
  badge?: ReactNode
  /** 가운데 칸(Figma Frame 10). Figma에서는 빈 칸이다 */
  children?: ReactNode
  className?: string
}

const profile = {
  child: {
    circle: 'bg-primary',
    image: profileChild,
    // Figma 63:2031: 70×77, 원 기준 왼쪽 -5px
    imageClass: 'top-0 -left-1.25 h-19.25 w-17.5',
    settings: {
      to: paths.childSettings,
      className: 'bg-primary-soft text-primary-strong',
    },
  },
  guardian: {
    circle: 'bg-guardian',
    image: profileGuardian,
    // Figma 63:2043: 74×74, 원 기준 왼쪽 -7px, 위 -3px
    imageClass: '-top-0.75 -left-1.75 size-18.5',
    settings: {
      to: paths.guardianSettings,
      className: 'bg-guardian-soft text-guardian-strong',
    },
  },
} as const

/** 아직 받지 못한 값. 공백만 있는 글자(' ', '\u00A0' 포함)다. */
function isBlank(value: ReactNode): value is string {
  return typeof value === 'string' && value.trim() === ''
}

// 불러오는 동안의 자리. 다른 화면의 불러오는 중 상자와 같은 색이다.
const PLACEHOLDER =
  'block animate-pulse rounded-full bg-surface-sunken motion-reduce:animate-none'

/**
 * Figma Header/아이(67:500), Header/보호자(67:501).
 * 높이 80px, 폭은 부모 폭 전체(콘텐츠 폭 342px).
 * Figma의 오른쪽 종 버튼은 동작이 없어서 빼고, 그 자리에 역할의 설정 화면 링크를 늘 둔다(#91).
 * 설정 화면에 있을 때는 NavLink 가 aria-current="page" 를 붙인다.
 */
export function Header({
  role,
  name,
  badge,
  children,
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
        {isBlank(name) ? (
          // 이름 한 줄(24px, 줄 높이 1.6)과 같은 높이에 막대를 둔다.
          <span aria-hidden className="flex h-9.5 items-center">
            <span
              data-placeholder="name"
              className={`h-6 w-20 ${PLACEHOLDER}`}
            />
          </span>
        ) : (
          <p className="font-display text-heading text-ink">{name}</p>
        )}
        {isBlank(badge) ? (
          // 배지 한 줄(12px, 줄 높이 1.625)과 같은 높이다.
          <span
            aria-hidden
            data-placeholder="badge"
            className={`h-5 w-24 ${PLACEHOLDER}`}
          />
        ) : typeof badge === 'string' ? (
          <p className="rounded-full bg-info-soft px-2.5 text-caption leading-relaxed font-bold text-info">
            {badge}
          </p>
        ) : (
          (badge ?? null)
        )}
      </div>

      <div className="h-13 min-w-0 flex-1">{children}</div>

      <NavLink
        to={p.settings.to}
        end
        aria-label="설정"
        className={`flex size-11 shrink-0 items-center justify-center rounded-full transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:translate-y-px ${p.settings.className}`}
      >
        <Icon name="settings" />
      </NavLink>
    </header>
  )
}
