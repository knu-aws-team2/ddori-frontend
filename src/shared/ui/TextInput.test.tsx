import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { TextInput } from '@/shared/ui/TextInput'

describe('TextInput', () => {
  it('라벨이 입력칸의 이름이 되고, placeholder를 보여 준다', () => {
    render(<TextInput label="이메일" placeholder="example@mail.com" />)
    const input = screen.getByRole('textbox', { name: '이메일' })
    expect(input).toHaveAttribute('placeholder', 'example@mail.com')
    expect(input).toHaveAttribute('type', 'text')
  })

  it('입력하면 onChange를 부르고 값이 바뀐다', async () => {
    const onChange = vi.fn()
    render(<TextInput label="이름" onChange={onChange} />)
    const input = screen.getByRole('textbox', { name: '이름' })
    await userEvent.type(input, '민지')
    expect(input).toHaveValue('민지')
    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it('라벨을 누르면 입력칸에 포커스가 간다', async () => {
    render(<TextInput label="전화번호" type="tel" />)
    await userEvent.click(screen.getByText('전화번호'))
    expect(screen.getByRole('textbox', { name: '전화번호' })).toHaveFocus()
  })

  it('type="password"를 넘길 수 있다', () => {
    render(<TextInput label="비밀번호" type="password" />)
    expect(screen.getByLabelText('비밀번호')).toHaveAttribute(
      'type',
      'password',
    )
  })

  it('error가 있으면 오류 문구를 설명으로 연결하고 aria-invalid를 단다', () => {
    render(<TextInput label="이메일" error="이메일 형식이 아니에요" />)
    const input = screen.getByRole('textbox', { name: '이메일' })
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('이메일 형식이 아니에요')
  })

  it('error가 없으면 aria-invalid를 달지 않는다', () => {
    render(<TextInput label="이메일" />)
    expect(screen.getByRole('textbox', { name: '이메일' })).not.toHaveAttribute(
      'aria-invalid',
    )
  })
})
