import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ConsentCheckbox } from '@/shared/ui/ConsentCheckbox'

describe('ConsentCheckbox', () => {
  it('문구가 이름인 체크박스를 그리고, 처음에는 해제 상태다', () => {
    render(<ConsentCheckbox>이용약관에 동의해요</ConsentCheckbox>)
    expect(
      screen.getByRole('checkbox', { name: '이용약관에 동의해요' }),
    ).not.toBeChecked()
  })

  it('체크박스나 문구를 누르면 선택과 해제가 바뀐다', async () => {
    render(<ConsentCheckbox>개인정보 수집에 동의해요</ConsentCheckbox>)
    const box = screen.getByRole('checkbox', {
      name: '개인정보 수집에 동의해요',
    })
    await userEvent.click(screen.getByText('개인정보 수집에 동의해요'))
    expect(box).toBeChecked()
    await userEvent.click(box)
    expect(box).not.toBeChecked()
  })

  it('checked와 onChange를 넘기면 화면이 상태를 관리한다', async () => {
    const onChange = vi.fn()
    render(
      <ConsentCheckbox checked onChange={onChange}>
        모두 동의해요
      </ConsentCheckbox>,
    )
    const box = screen.getByRole('checkbox', { name: '모두 동의해요' })
    expect(box).toBeChecked()
    await userEvent.click(box)
    expect(onChange).toHaveBeenCalledOnce()
  })

  it('Space 키로도 바꿀 수 있다', async () => {
    render(<ConsentCheckbox>알림을 받을래요</ConsentCheckbox>)
    const box = screen.getByRole('checkbox', { name: '알림을 받을래요' })
    box.focus()
    await userEvent.keyboard(' ')
    expect(box).toBeChecked()
  })

  it('원은 선택이면 분홍, 해제면 흰 바탕에 회색 테두리 클래스를 갖는다', () => {
    const { container } = render(<ConsentCheckbox>동의</ConsentCheckbox>)
    const circle = container.querySelector('[data-checkbox-circle]')
    expect(circle).toHaveClass(
      'bg-surface',
      'border-border',
      'peer-checked:bg-guardian',
    )
    expect(circle?.querySelector('[data-icon="check"]')).toBeInTheDocument()
  })

  it('disabled면 눌러도 바뀌지 않는다', async () => {
    render(<ConsentCheckbox disabled>동의</ConsentCheckbox>)
    const box = screen.getByRole('checkbox', { name: '동의' })
    await userEvent.click(box)
    expect(box).not.toBeChecked()
  })
})
