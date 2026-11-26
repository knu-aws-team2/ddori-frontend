import { useId, type ComponentProps } from 'react'

type TextInputProps = Omit<ComponentProps<'input'>, 'id'> & {
  /** 입력칸 위에 보이는 라벨. 입력칸의 이름이 된다 */
  label: string
  /** 입력칸 아래 오류 문구. 있으면 aria-invalid 로 알린다 */
  error?: string
  id?: string
}

/**
 * Figma Input/텍스트(62:438). 라벨과 입력칸을 한 묶음으로 그린다.
 * 폭은 부모 폭 전체(콘텐츠 폭 342px). 입력칸 높이 52px.
 */
export function TextInput({
  label,
  error,
  id,
  type = 'text',
  className,
  ...rest
}: TextInputProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const errorId = `${inputId}-error`

  return (
    <div
      className={['flex w-full flex-col gap-2', className]
        .filter(Boolean)
        .join(' ')}
    >
      <label htmlFor={inputId} className="font-display text-label text-ink">
        {label}
      </label>
      <input
        id={inputId}
        type={type}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={[
          'h-13 w-full rounded-input border-2 bg-surface-muted px-4 text-label text-ink',
          'placeholder:text-ink-subtle focus:outline-none',
          error
            ? 'border-danger'
            : 'border-transparent focus:border-ink-subtle',
        ].join(' ')}
        {...rest}
      />
      {error && (
        <p id={errorId} className="text-meta text-danger-strong">
          {error}
        </p>
      )}
    </div>
  )
}
