import { useId } from 'react'

export type Role = 'child' | 'guardian'

type RoleSegmentedProps = {
  value: Role
  onChange: (role: Role) => void
  /** 스크린 리더가 읽는 묶음 이름 */
  label?: string
  className?: string
}

const options: { value: Role; label: string }[] = [
  { value: 'child', label: '아이' },
  { value: 'guardian', label: '보호자' },
]

/** 선택 칸 위치와 색. 아이는 왼쪽 초록, 보호자는 오른쪽 분홍. */
const thumb: Record<Role, string> = {
  child: 'translate-x-0 bg-primary',
  // 칸 폭(100%)에 칸 사이 gap-1(0.25rem)을 더해야 오른쪽 칸에 딱 맞는다.
  guardian: 'translate-x-[calc(100%+0.25rem)] bg-guardian',
}

/**
 * Figma Segmented/역할(62:437). 아이(초록)와 보호자(분홍) 중 하나를 고른다.
 * 실제 radio 를 써서 방향키로도 바꿀 수 있다. 높이 56px, 폭은 부모 폭 전체.
 * 선택 칸은 라벨 뒤에 하나만 두고 옆으로 미끄러지며 색이 바뀐다(#130).
 * 처음 그릴 때는 이전 값이 없어 transition 이 돌지 않는다.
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
        'relative flex h-14 w-full gap-1 rounded-full bg-surface-sunken p-1.25',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/*
        트랙 안쪽 여백 p-1.25(5px)만큼 띄우고, 폭은 (트랙 - 양쪽 여백 10px - gap 4px) / 2
        = 50% - 0.4375rem 로 라벨 한 칸과 같다.
        움직임 줄이기를 켜면 이동은 바로 끝나고 색만 바뀐다.
      */}
      <span
        aria-hidden
        data-role-thumb={value}
        className={[
          'pointer-events-none absolute inset-y-1.25 left-1.25 w-[calc(50%-0.4375rem)] rounded-full shadow-thumb',
          'transition-[translate,background-color] duration-250 ease-snappy motion-reduce:transition-[background-color]',
          thumb[value],
        ].join(' ')}
      />
      {options.map((option) => {
        const checked = option.value === value
        return (
          <label
            key={option.value}
            data-checked={checked}
            className={[
              'relative flex min-w-0 flex-1 cursor-pointer items-center justify-center rounded-full font-display text-title-sm transition-colors duration-250 ease-snappy',
              'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink',
              checked ? 'text-ink' : 'text-ink-subtle',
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
