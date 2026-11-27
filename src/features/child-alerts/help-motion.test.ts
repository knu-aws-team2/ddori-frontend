import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { AlertScreen } from '@/features/child-alerts/alert-screen'
import { useHelpEntered } from '@/features/child-alerts/help-motion'
import type { ReplyView } from '@/features/child-alerts/reply-view'

type Props = {
  alertId?: number | null
  screen: AlertScreen | null
  view: ReplyView
}

const NONE: ReplyView = { kind: 'none' }
const SENDING_HELP: ReplyView = { kind: 'saving', status: 'HELP', slow: false }
const SENDING_SAFE: ReplyView = { kind: 'saving', status: 'SAFE', slow: false }
const HELP_ERROR: ReplyView = {
  kind: 'error',
  status: 'HELP',
  reason: 'general',
  canRetry: true,
  saved: null,
}
const LOCATING: ReplyView = { kind: 'helpLocating' }
const HELP: ReplyView = { kind: 'help' }

function setup(initial: Props) {
  return renderHook(
    ({ alertId = 1, screen, view }: Props) =>
      useHelpEntered(alertId, screen, view),
    {
      initialProps: initial,
    },
  )
}

describe('useHelpEntered', () => {
  it('K-02 에서 도와줘요를 보내 K-03 으로 바뀌면 true 이고, 위치 문구가 바뀌어도 남는다', () => {
    const { result, rerender } = setup({ screen: 'alert', view: NONE })
    rerender({ screen: 'alert', view: SENDING_HELP })
    expect(result.current).toBe(false)
    rerender({ screen: 'help', view: LOCATING })
    expect(result.current).toBe(true)
    rerender({ screen: 'help', view: HELP })
    expect(result.current).toBe(true)
  })

  it('저장된 값이 먼저 들어와 보내는 중인 채로 K-03 이 되어도 true 다', () => {
    const { result, rerender } = setup({ screen: 'alert', view: SENDING_HELP })
    rerender({ screen: 'help', view: SENDING_HELP })
    expect(result.current).toBe(true)
    rerender({ screen: 'help', view: LOCATING })
    expect(result.current).toBe(true)
  })

  it('저장된 도와줘요로 처음부터 K-03 이면 false 다', () => {
    const { result, rerender } = setup({ screen: 'help', view: HELP })
    expect(result.current).toBe(false)
    rerender({ screen: 'help', view: LOCATING })
    expect(result.current).toBe(false)
  })

  it('누르지 않았는데 상세를 늦게 불러와 K-03 이 되면 false 다', () => {
    const { result, rerender } = setup({ screen: 'alert', view: NONE })
    rerender({ screen: 'help', view: HELP })
    expect(result.current).toBe(false)
  })

  it('K-03 에서 이제 괜찮아요를 보내 K-04 로 가면 false 로 돌아간다', () => {
    const { result, rerender } = setup({ screen: 'alert', view: SENDING_HELP })
    rerender({ screen: 'help', view: HELP })
    rerender({ screen: 'help', view: SENDING_SAFE })
    expect(result.current).toBe(true)
    rerender({ screen: 'safe', view: { kind: 'safe' } })
    expect(result.current).toBe(false)
  })

  it('K-03 에서 이미 도와줘요가 저장된 다른 알림으로 바뀌면 false 로 돌아간다', () => {
    const { result, rerender } = setup({
      alertId: 1,
      screen: 'alert',
      view: SENDING_HELP,
    })
    rerender({ alertId: 1, screen: 'help', view: HELP })
    expect(result.current).toBe(true)

    rerender({ alertId: 2, screen: 'help', view: HELP })
    expect(result.current).toBe(false)
  })

  it('도와줘요를 보내는 중 이미 도와줘요가 저장된 다른 알림으로 바뀌면 false 다', () => {
    const { result, rerender } = setup({
      alertId: 1,
      screen: 'alert',
      view: SENDING_HELP,
    })
    rerender({ alertId: 2, screen: 'help', view: HELP })
    expect(result.current).toBe(false)
  })

  it('도와줘요 전송이 실패한 뒤 지연된 상세 응답으로 K-03 이 되어도 false 다', () => {
    const { result, rerender } = setup({ screen: 'alert', view: SENDING_HELP })
    rerender({ screen: 'alert', view: HELP_ERROR })
    expect(result.current).toBe(false)

    rerender({ screen: 'help', view: HELP })
    expect(result.current).toBe(false)
  })
})
