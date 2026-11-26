import { useId } from 'react'

export type Role = 'child' | 'guardian'

type RoleSegmentedProps = {
  value: Role
  onChange: (role: Role) => void
  /** 스크린 리더가 읽는 묶음 이름 */
  label?: string
  className?: string
}

const options: { value: Role; label: string; selected: string }[] = [
  { value: 'child', label: '아이', selected: 'bg-primary' },
  { value: 'guardian', label: '보호자', selected: 'bg-guardian' },
]

/**
 * Figma Segmented/역할(62:437). 아이(초록)와 보호자(분홍) 중 하나를 고른다.
 * 실제 radio 를 써서 방향키로도 바꿀 수 있다. 높이 56px, 폭은 부모 폭 전체.
 */
export function RoleSegmented({
  value,
  onChange,
  label = '역할',
  className,
}: RoleSegmentedProps) {
  const name = useId()
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={[
        'flex h-14 w-full gap-1 rounded-full bg-surface-sunken p-1.25',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {options.map((option) => {
        const checked = option.value === value
        return (
          <label
            key={option.value}
            data-checked={checked}
            className={[
              'flex min-w-0 flex-1 cursor-pointer items-center justify-center rounded-full font-display text-title-sm transition-colors',
              'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink',
              checked
                ? `${option.selected} text-ink shadow-thumb`
                : 'text-ink-subtle',
            ].join(' ')}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={checked}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        )
      })}
    </div>
  )
}
