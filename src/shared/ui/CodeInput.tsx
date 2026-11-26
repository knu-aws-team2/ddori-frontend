import {
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
} from 'react'

const LENGTH = 6

type CodeInputProps = {
  /** 묶음 이름. 칸마다 "<label> 1번째 자리" 처럼 이름이 붙는다 */
  label?: string
  /** 처음 값(숫자 6자리까지) */
  defaultValue?: string
  /** 칸이 바뀔 때마다 지금까지 넣은 숫자를 받는다 */
  onChange?: (code: string) => void
  /** 6칸을 다 채우면 코드를 받는다 */
  onComplete?: (code: string) => void
  disabled?: boolean
  className?: string
}

function toCells(value: string): string[] {
  const digits = value.replace(/\D/g, '').slice(0, LENGTH)
  return Array.from({ length: LENGTH }, (_, i) => digits[i] ?? '')
}

/**
 * S-03 연결 코드 6칸 입력(62:518). 숫자만 받는다.
 * 숫자를 넣으면 다음 칸으로, 빈 칸에서 Backspace는 앞 칸으로 간다.
 * 6자리를 붙여 넣으면 칸에 나눠 넣는다. 지금 입력하는 칸은 초록 테두리로 보인다.
 */
export function CodeInput({
  label = '연결 코드',
  defaultValue = '',
  onChange,
  onComplete,
  disabled,
  className,
}: CodeInputProps) {
  const [cells, setCells] = useState(() => toCells(defaultValue))
  const refs = useRef<(HTMLInputElement | null)[]>([])

  function focusCell(index: number) {
    const el = refs.current[Math.max(0, Math.min(LENGTH - 1, index))]
    el?.focus()
    el?.select()
  }

  function commit(next: string[]) {
    setCells(next)
    const code = next.join('')
    onChange?.(code)
    if (code.length === LENGTH) onComplete?.(code)
  }

  /** start 칸부터 숫자를 차례로 채우고, 마지막으로 채운 다음 칸으로 간다 */
  function fillFrom(start: number, digits: string) {
    const next = [...cells]
    const chars = digits.slice(0, LENGTH - start).split('')
    chars.forEach((d, i) => {
      next[start + i] = d
    })
    commit(next)
    focusCell(start + chars.length)
  }

  function handleChange(index: number, raw: string) {
    const digits = raw.replace(/\D/g, '')
    if (raw !== '' && digits === '') return // 숫자가 아닌 글자는 무시
    if (digits === '') {
      const next = [...cells]
      next[index] = ''
      commit(next)
      return
    }
    // 이미 숫자가 있는 칸에 하나를 더 치면 새로 친 숫자만 남긴다
    if (digits.length === 2 && cells[index] !== '') {
      fillFrom(index, digits[0] === cells[index] ? digits[1] : digits[0])
      return
    }
    fillFrom(index, digits)
  }

  function handleKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && cells[index] === '' && index > 0) {
      e.preventDefault()
      const next = [...cells]
      next[index - 1] = ''
      commit(next)
      focusCell(index - 1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      focusCell(index - 1)
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      focusCell(index + 1)
    }
  }

  function handlePaste(index: number, e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault()
    const digits = e.clipboardData.getData('text').replace(/\D/g, '')
    if (digits) fillFrom(index, digits)
  }

  return (
    <div
      role="group"
      aria-label={label}
      className={['flex w-full gap-2', className].filter(Boolean).join(' ')}
    >
      {cells.map((cell, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`${label} ${i + 1}번째 자리`}
          value={cell}
          disabled={disabled}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={(e) => handlePaste(i, e)}
          onFocus={(e) => e.target.select()}
          className={[
            'h-15 w-full min-w-0 flex-1 rounded-sm border-[2.5px] border-transparent bg-surface-muted text-center font-display text-hero text-ink',
            'caret-transparent focus:border-primary focus:bg-surface focus:outline-none',
            'disabled:opacity-50',
          ].join(' ')}
        />
      ))}
    </div>
  )
}
