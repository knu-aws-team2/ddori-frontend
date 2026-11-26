import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CodeInput } from '@/shared/ui/CodeInput'

const cell = (n: number) =>
  screen.getByRole('textbox', { name: `연결 코드 ${n}번째 자리` })

describe('CodeInput', () => {
  it('연결 코드 묶음 안에 숫자 키패드를 쓰는 6칸이 있다', () => {
    render(<CodeInput />)
    expect(screen.getByRole('group', { name: '연결 코드' })).toBeInTheDocument()
    expect(screen.getAllByRole('textbox')).toHaveLength(6)
    expect(cell(1)).toHaveAttribute('inputmode', 'numeric')
    expect(cell(1)).toHaveAttribute('autocomplete', 'one-time-code')
  })

  it('숫자를 치면 다음 칸으로 넘어가고, 6칸을 채우면 onComplete를 부른다', async () => {
    const onChange = vi.fn()
    const onComplete = vi.fn()
    render(<CodeInput onChange={onChange} onComplete={onComplete} />)
    await userEvent.click(cell(1))
    await userEvent.keyboard('12345')
    expect(cell(6)).toHaveFocus()
    expect(onComplete).not.toHaveBeenCalled()
    await userEvent.keyboard('6')
    expect(onChange).toHaveBeenLastCalledWith('123456')
    expect(onComplete).toHaveBeenCalledExactlyOnceWith('123456')
  })

  it('숫자가 아닌 글자는 받지 않는다', async () => {
    render(<CodeInput />)
    await userEvent.click(cell(1))
    await userEvent.keyboard('a')
    expect(cell(1)).toHaveValue('')
    expect(cell(1)).toHaveFocus()
  })

  it('빈 칸에서 Backspace를 누르면 앞 칸을 지우고 그 칸으로 간다', async () => {
    render(<CodeInput />)
    await userEvent.click(cell(1))
    await userEvent.keyboard('12')
    expect(cell(3)).toHaveFocus()
    await userEvent.keyboard('{Backspace}')
    expect(cell(2)).toHaveFocus()
    expect(cell(2)).toHaveValue('')
    expect(cell(1)).toHaveValue('1')
  })

  it('6자리를 붙여 넣으면 칸마다 나눠 넣는다', async () => {
    const onComplete = vi.fn()
    render(<CodeInput onComplete={onComplete} />)
    await userEvent.click(cell(1))
    await userEvent.paste('48-29 17')
    expect(
      screen
        .getAllByRole('textbox')
        .map((el) => (el as HTMLInputElement).value),
    ).toEqual(['4', '8', '2', '9', '1', '7'])
    expect(onComplete).toHaveBeenCalledWith('482917')
  })

  it('이미 숫자가 있는 칸을 고르고 치면 새 숫자로 바뀐다', async () => {
    render(<CodeInput defaultValue="123456" />)
    await userEvent.click(cell(3))
    await userEvent.keyboard('9')
    expect(cell(3)).toHaveValue('9')
    expect(cell(4)).toHaveFocus()
  })

  it('방향키로 칸을 옮길 수 있다', async () => {
    render(<CodeInput />)
    await userEvent.click(cell(2))
    await userEvent.keyboard('{ArrowRight}')
    expect(cell(3)).toHaveFocus()
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(cell(1)).toHaveFocus()
  })

  it('label로 묶음과 칸 이름을 바꿀 수 있다', () => {
    render(<CodeInput label="인증 번호" />)
    expect(screen.getByRole('group', { name: '인증 번호' })).toBeInTheDocument()
    expect(
      screen.getByRole('textbox', { name: '인증 번호 1번째 자리' }),
    ).toBeInTheDocument()
  })
})
