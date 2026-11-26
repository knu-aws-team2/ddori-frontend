import type { ComponentProps, ReactNode } from 'react'
import { Icon } from '@/shared/ui/Icon'

type ConsentCheckboxProps = Omit<
  ComponentProps<'input'>,
  'type' | 'children'
> & {
  /** 체크박스 옆 문구. 체크박스의 이름이 된다 */
  children: ReactNode
}

/**
 * Figma Checkbox/동의(64:452). 선택은 분홍 원에 흰 체크, 해제는 흰 원에 회색 체크.
 * 실제 checkbox 를 쓰고, 문구까지 줄 전체를 눌러도 바뀐다(터치 영역 44px).
 * checked/onChange 또는 defaultChecked 를 그대로 넘긴다.
 */
export function ConsentCheckbox({
  children,
  className,
  ...rest
}: ConsentCheckboxProps) {
  return (
    <label
      className={[
        'flex min-h-11 w-full cursor-pointer items-center gap-3 text-label text-ink',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <input type="checkbox" className="peer sr-only" {...rest} />
      <span
        aria-hidden
        data-checkbox-circle
        className={[
          'flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-border bg-surface text-border',
          'peer-checked:border-guardian peer-checked:bg-guardian peer-checked:text-surface',
          'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink',
          'peer-disabled:opacity-50',
        ].join(' ')}
      >
        <Icon name="check" size={14} />
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </label>
  )
}
