import { act, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  clearDismissedAlerts,
  DISMISSED_ALERT_STORAGE_KEYS,
  dismissAlert,
  getDismissedAlert,
  useDismissedAlert,
} from '@/entities/alert/dismissed'

function Probe({ scope }: { scope: 'child' | 'guardian' }) {
  const value = useDismissedAlert(scope)
  return <p data-testid={scope}>{value ?? 'none'}</p>
}

describe('dismissed alert store', () => {
  it('아이와 보호자 닫힘 기록을 각자 저장하고 clearDismissedAlerts 로 모두 비운다', () => {
    render(
      <>
        <Probe scope="child" />
        <Probe scope="guardian" />
      </>,
    )
    expect(screen.getByTestId('child')).toHaveTextContent('none')
    expect(screen.getByTestId('guardian')).toHaveTextContent('none')

    act(() => dismissAlert('child', '5:t1'))
    expect(getDismissedAlert('child')).toBe('5:t1')
    expect(getDismissedAlert('guardian')).toBeNull()
    expect(screen.getByTestId('child')).toHaveTextContent('5:t1')

    act(() => dismissAlert('guardian', '5:10@t1'))
    expect(screen.getByTestId('guardian')).toHaveTextContent('5:10@t1')

    act(() => clearDismissedAlerts())
    expect(getDismissedAlert('child')).toBeNull()
    expect(getDismissedAlert('guardian')).toBeNull()
    expect(screen.getByTestId('child')).toHaveTextContent('none')
    expect(screen.getByTestId('guardian')).toHaveTextContent('none')
  })

  it('localStorage 쓰기에 실패하면 메모리 폴백을 쓰고, 다른 탭의 storage 이벤트가 오면 폴백을 비운다', () => {
    render(<Probe scope="child" />)
    const setItem = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new DOMException('QuotaExceededError')
      })

    act(() => dismissAlert('child', '5:t1'))
    expect(getDismissedAlert('child')).toBe('5:t1')
    expect(screen.getByTestId('child')).toHaveTextContent('5:t1')

    setItem.mockRestore()
    window.localStorage.setItem(DISMISSED_ALERT_STORAGE_KEYS.child, '6:t2')
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: DISMISSED_ALERT_STORAGE_KEYS.child,
          newValue: '6:t2',
        }),
      )
    })
    expect(getDismissedAlert('child')).toBe('6:t2')
    expect(screen.getByTestId('child')).toHaveTextContent('6:t2')

    window.localStorage.clear()
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: null }))
    })
    expect(getDismissedAlert('child')).toBeNull()
    expect(screen.getByTestId('child')).toHaveTextContent('none')
  })
})
