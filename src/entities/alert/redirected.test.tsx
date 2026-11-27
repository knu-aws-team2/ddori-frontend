import { act, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  clearRedirectedAlert,
  getRedirectedAlert,
  markAlertRedirected,
  REDIRECTED_ALERT_STORAGE_KEY,
  useRedirectedAlert,
} from '@/entities/alert/redirected'

function Probe() {
  const value = useRedirectedAlert()
  return <p data-testid="redirected">{value ?? 'none'}</p>
}

describe('홈으로 보낸 알림 기록', () => {
  it('알림 id 하나를 저장하고 화면에 알리며, clearRedirectedAlert 로 비운다', () => {
    render(<Probe />)
    expect(getRedirectedAlert()).toBeNull()
    expect(screen.getByTestId('redirected')).toHaveTextContent('none')

    act(() => markAlertRedirected(5))
    expect(getRedirectedAlert()).toBe(5)
    expect(window.localStorage.getItem(REDIRECTED_ALERT_STORAGE_KEY)).toBe('5')
    expect(screen.getByTestId('redirected')).toHaveTextContent('5')

    act(() => markAlertRedirected(9))
    expect(getRedirectedAlert()).toBe(9)

    act(() => clearRedirectedAlert())
    expect(getRedirectedAlert()).toBeNull()
    expect(screen.getByTestId('redirected')).toHaveTextContent('none')
  })

  it('숫자가 아닌 저장값은 기록 없음으로 본다', () => {
    window.localStorage.setItem(REDIRECTED_ALERT_STORAGE_KEY, 'abc')
    expect(getRedirectedAlert()).toBeNull()
  })

  it('localStorage 쓰기에 실패하면 메모리에 두고, 다른 탭의 storage 이벤트가 오면 저장소 값을 따른다', () => {
    render(<Probe />)
    const setItem = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new DOMException('QuotaExceededError')
      })
    act(() => markAlertRedirected(5))
    expect(getRedirectedAlert()).toBe(5)
    expect(screen.getByTestId('redirected')).toHaveTextContent('5')
    setItem.mockRestore()

    window.localStorage.setItem(REDIRECTED_ALERT_STORAGE_KEY, '6')
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: REDIRECTED_ALERT_STORAGE_KEY,
          newValue: '6',
        }),
      )
    })
    expect(getRedirectedAlert()).toBe(6)
    expect(screen.getByTestId('redirected')).toHaveTextContent('6')
  })
})
