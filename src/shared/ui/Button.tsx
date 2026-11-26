import type { ComponentProps } from 'react'
import { Link, type LinkProps } from 'react-router'
import { Icon, type IconName } from '@/shared/ui/Icon'

export type ButtonColor = 'green' | 'red' | 'yellow' | 'white' | 'pink' | 'ink'
export type ButtonSize = 'L' | 'S'

type ButtonStyleProps = {
  /** Figma 색: 초록, 빨강, 노랑, 흰색. pink(보호자 분홍), ink(검정)는 Figma Button에 없지만 요청으로 추가 */
  color?: ButtonColor
  /** L 64px, S 46px. 둘 다 터치 영역 44px 이상 */
  size?: ButtonSize
  /** 글자 앞에 놓는 아이콘. 색은 글자색을 따른다 */
  icon?: IconName
}

/** `to`가 없으면 <button>을 그린다 */
type ButtonAsButton = ButtonStyleProps &
  Omit<ComponentProps<'button'>, 'color'> & { to?: undefined }

/** `to`를 넘기면 화면 이동이라 react-router <Link>(a)로 그린다 */
type ButtonAsLink = ButtonStyleProps & Omit<LinkProps, 'color'>

export type ButtonProps = ButtonAsButton | ButtonAsLink

const colorClass: Record<ButtonColor, string> = {
  green: 'bg-primary text-ink',
  red: 'bg-danger text-surface',
  yellow: 'bg-accent text-ink',
  white: 'bg-surface text-ink',
  pink: 'bg-guardian text-ink',
  ink: 'bg-ink text-surface',
}

const sizeClass: Record<ButtonSize, string> = {
  L: 'h-16 rounded-lg text-button',
  S: 'h-11.5 rounded-md text-card-title',
}

const iconSize: Record<ButtonSize, number> = { L: 26, S: 20 }

/**
 * Figma Button(48:124). 기본 폭은 부모 폭 전체(콘텐츠 폭 342px)다.
 * 폭을 바꾸려면 className으로 w-* 를 넘긴다.
 * `to`를 넘기면 같은 모양의 링크가 된다.
 */
export function Button({
  color = 'green',
  size = 'L',
  icon,
  className,
  children,
  ...rest
}: ButtonProps) {
  const classes = [
    'flex w-full items-center justify-center gap-2 px-4 font-display leading-none whitespace-nowrap shadow-raised',
    'cursor-pointer transition-transform active:translate-y-px',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
    'disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0',
    colorClass[color],
    sizeClass[size],
    className,
  ]
    .filter(Boolean)
    .join(' ')
  const content = (
    <>
      {icon && <Icon name={icon} size={iconSize[size]} />}
      {children}
    </>
  )

  if (isLinkProps(rest)) {
    return (
      <Link data-color={color} data-size={size} className={classes} {...rest}>
        {content}
      </Link>
    )
  }

  const { type = 'button', ...buttonProps } = rest
  return (
    <button
      type={type}
      data-color={color}
      data-size={size}
      className={classes}
      {...buttonProps}
    >
      {content}
    </button>
  )
}

type RestProps<T> = Omit<T, keyof ButtonStyleProps | 'className' | 'children'>

function isLinkProps(
  rest: RestProps<ButtonAsButton> | RestProps<ButtonAsLink>,
): rest is RestProps<ButtonAsLink> {
  return rest.to !== undefined
}
