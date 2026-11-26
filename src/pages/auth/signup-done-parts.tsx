import type { ComponentProps } from 'react'

// S-05 에만 있는 작은 조각. 공통 컴포넌트(src/shared/ui)에 고르기 칸과 읽기 전용 코드 칸이 없어서 화면 쪽에 둔다.

type SelectFieldProps = Omit<ComponentProps<'select'>, 'children'> & {
  /** 고르기 칸의 이름. 보이지 않게 둔다(묶음 이름 "사는 곳"이 보인다). */
  label: string
  /** 아무것도 고르지 않았을 때의 첫 항목 */
  placeholder: string
  options: readonly { value: string; label: string }[]
  invalid?: boolean
}

/**
 * 브라우저 기본 select 를 Input/텍스트(62:438) 입력칸 모양으로 꾸몄다(높이 52px).
 * 기본 select 라 키보드와 스크린 리더, 폰의 고르기 화면을 그대로 쓴다.
 */
export function SelectField({
  label,
  placeholder,
  options,
  invalid,
  className,
  ...rest
}: SelectFieldProps) {
  return (
    <label
      className={['flex min-w-0 flex-1', className].filter(Boolean).join(' ')}
    >
      <span className="sr-only">{label}</span>
      <select
        aria-invalid={invalid ? true : undefined}
        className={[
          'h-13 w-full min-w-0 cursor-pointer rounded-input border-2 bg-surface-muted px-3 text-label text-ink',
          'focus:outline-none disabled:cursor-not-allowed disabled:opacity-50',
          invalid
            ? 'border-danger'
            : 'border-transparent focus:border-ink-subtle',
        ].join(' ')}
        {...rest}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}

/**
 * 연결 코드 6칸 표시(Figma 64:511). 입력칸이 아니라 읽기 전용이다.
 * 칸마다 숫자를 그리고, 스크린 리더에는 숫자를 하나씩 띄어 읽힌다(만 단위 숫자로 읽지 않게).
 */
export function LinkCodeDigits({ code }: { code: string }) {
  return (
    <>
      <span aria-hidden className="flex w-full gap-2">
        {code.split('').map((digit, index) => (
          <span
            key={index}
            className="flex h-15 min-w-0 flex-1 items-center justify-center rounded-sm bg-guardian-soft font-display text-hero text-guardian-strong"
          >
            {digit}
          </span>
        ))}
      </span>
      <span className="sr-only">{code.split('').join(' ')}</span>
    </>
  )
}
