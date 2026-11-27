import type { ReactNode } from 'react'
import { Icon, type IconName } from '@/shared/ui/Icon'

export type CardHeadingTone = 'child' | 'guardian' | 'warning'

const tiles: Record<CardHeadingTone, string> = {
  child: 'bg-primary-soft text-primary-strong',
  guardian: 'bg-guardian-muted text-guardian-strong',
  warning: 'bg-warning-soft text-ink',
}

type Props = {
  /** h2 의 id. 카드 section 의 aria-labelledby 가 가리킨다. */
  id: string
  icon: IconName
  title: string
  tone: CardHeadingTone
  description?: string
  /** 제목 아래 열에 더 놓을 것(상태 문단 등). */
  children?: ReactNode
}

/** 설정 카드의 머리. 아이콘 타일, 제목, 설명. 설명은 분홍과 초록 배경에서 대비가 나오도록 text-ink 를 쓴다. */
export function CardHeading({
  id,
  icon,
  title,
  tone,
  description,
  children,
}: Props) {
  return (
    <div className="flex items-center gap-3">
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-sm ${tiles[tone]}`}
      >
        <Icon name={icon} />
      </span>
      <div className="flex min-w-0 flex-col">
        <h2 id={id} className="font-display text-card-title text-ink">
          {title}
        </h2>
        {description ? (
          <p className="text-meta break-keep text-ink">{description}</p>
        ) : null}
        {children}
      </div>
    </div>
  )
}
