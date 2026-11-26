import type { ComponentProps } from 'react'
import { Icon, type IconName } from '@/shared/ui/Icon'

export type ButtonColor = 'green' | 'red' | 'yellow' | 'white' | 'pink'
export type ButtonSize = 'L' | 'S'

type ButtonProps = Omit<ComponentProps<'button'>, 'color'> & {
  /** Figma 색: 초록, 빨강, 노랑, 흰색. pink(보호자 분홍)는 Figma Button에 없지만 요청으로 추가 */
  color?: ButtonColor
  /** L 64px, S 46px. 둘 다 터치 영역 44px 이상 */
  size?: ButtonSize
  /** 글자 앞에 놓는 아이콘. 색은 글자색을 따른다 */
  icon?: IconName
}

const colorClass: Record<ButtonColor, string> = {
  green: 'bg-primary text-ink',
  red: 'bg-danger text-surface',
  yellow: 'bg-accent text-ink',
  white: 'bg-surface text-ink',
  pink: 'bg-guardian text-ink',
}

const sizeClass: Record<ButtonSize, string> = {
  L: 'h-16 rounded-lg text-button',
  S: 'h-11.5 rounded-md text-card-title',
}

const iconSize: Record<ButtonSize, number> = { L: 26, S: 20 }

/**
 * Figma Button(48:124). 기본 폭은 부모 폭 전체(콘텐츠 폭 342px)다.
 * 폭을 바꾸려면 className으로 w-* 를 넘긴다.
 */
export function Button({
  color = 'green',
  size = 'L',
  icon,
  type = 'button',
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      data-color={color}
      data-size={size}
      className={[
        'flex w-full items-center justify-center gap-2 px-4 font-display leading-none whitespace-nowrap shadow-raised',
        'cursor-pointer transition-transform active:translate-y-px',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
        'disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0',
        colorClass[color],
        sizeClass[size],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {icon && <Icon name={icon} size={iconSize[size]} />}
      {children}
    </button>
  )
}
