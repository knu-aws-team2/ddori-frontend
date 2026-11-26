import type { ReactNode } from 'react'
import { Icon, type IconName } from '@/shared/ui/Icon'

type RecordRowProps = {
  /** 기록 시각. 예: 14:46 */
  time: string
  /** 기록 내용. 예: 아이가 '괜찮아요'를 눌렀어요 */
  children: ReactNode
  /** 시각 뒤에 놓는 선택 아이콘 (예: 배지, 경고 등) */
  icon?: IconName
  /** 아이콘 색 등 추가 클래스. 기본은 text-guardian-strong */
  iconClassName?: string
  className?: string
}

/**
 * Figma Row/기록(48:171).
 * 보호자 현황과 기록 화면에서 시각, 선택 아이콘, 내용을 한 줄로 보여 준다.
 * 폭은 부모 폭 전체(콘텐츠 폭 342px)다.
 */
export function RecordRow({
  time,
  children,
  icon,
  iconClassName,
  className,
}: RecordRowProps) {
  return (
    <div
      className={[
        'flex w-full items-center gap-2 rounded-md bg-guardian-soft px-3.5 py-3',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <time className="shrink-0 text-meta leading-normal font-bold whitespace-nowrap text-guardian-strong">
        {time}
      </time>
      {icon ? (
        <Icon
          name={icon}
          size={16}
          className={iconClassName ?? 'text-guardian-strong'}
        />
      ) : null}
      <p className="min-w-0 flex-1 text-body-sm leading-normal text-ink">
        {children}
      </p>
    </div>
  )
}
