import { describe, expect, it } from 'vitest'
import { decideAlertRedirect } from '@/features/child-alerts/alert-redirect'

const base = {
  pathname: '/child/shelter',
  latestId: 5,
  detail: 'open',
  redirectedId: null,
} as const

describe('decideAlertRedirect', () => {
  it('가장 최근 알림이 없으면 아무것도 하지 않는다', () => {
    expect(decideAlertRedirect({ ...base, latestId: null })).toBe('none')
  })

  it('상세를 기다리는 동안은 아무것도 하지 않는다', () => {
    expect(decideAlertRedirect({ ...base, detail: 'loading' })).toBe('none')
  })

  it('상세가 없는 알림(404)이거나 이미 응답했으면 보내지 않는다', () => {
    expect(decideAlertRedirect({ ...base, detail: 'notFound' })).toBe('none')
    expect(decideAlertRedirect({ ...base, detail: 'replied' })).toBe('none')
  })

  it('상세가 멈춰 있으면(paused) 홈에서는 기다리고, 다른 화면에서는 홈으로 보낸다', () => {
    expect(
      decideAlertRedirect({ ...base, pathname: '/child', detail: 'paused' }),
    ).toBe('none')
    expect(decideAlertRedirect({ ...base, detail: 'paused' })).toBe('redirect')
  })

  it('이미 홈으로 보낸(또는 홈에서 본) 알림이면 보내지 않는다', () => {
    expect(decideAlertRedirect({ ...base, redirectedId: 5 })).toBe('none')
  })

  it('다른 알림을 보낸 기록은 새 알림을 막지 않는다', () => {
    expect(decideAlertRedirect({ ...base, redirectedId: 3 })).toBe('redirect')
  })

  it('홈에 있으면 기록만 남긴다', () => {
    expect(decideAlertRedirect({ ...base, pathname: '/child' })).toBe('mark')
    expect(decideAlertRedirect({ ...base, pathname: '/child/' })).toBe('mark')
  })

  it('그 밖의 아이 화면에서는 홈으로 보낸다', () => {
    for (const pathname of [
      '/child/shelter',
      '/child/learn',
      '/child/learn/ask',
      '/child/settings',
      '/child/learn/lessons/2',
    ]) {
      expect(decideAlertRedirect({ ...base, pathname })).toBe('redirect')
    }
  })
})
