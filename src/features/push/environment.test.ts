import { describe, expect, it } from 'vitest'
import { detectSupport, getPushEnvironment } from './environment'

const android = {
  userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/120.0 Mobile',
  platform: 'Linux armv81',
  maxTouchPoints: 5,
  standalone: false,
  hasServiceWorker: true,
  hasPushManager: true,
  hasNotification: true,
}
const iphoneSafari = {
  ...android,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari',
  platform: 'iPhone',
}

describe('detectSupport', () => {
  it('안드로이드 크롬은 supported', () => {
    expect(detectSupport(android)).toBe('supported')
  })
  it('홈 화면에 추가하지 않은 아이폰은 ios-browser', () => {
    expect(detectSupport({ ...iphoneSafari, standalone: false })).toBe(
      'ios-browser',
    )
  })
  it('홈 화면에서 연 아이폰은 supported', () => {
    expect(detectSupport({ ...iphoneSafari, standalone: true })).toBe(
      'supported',
    )
  })
  it('데스크톱 UA 로 오는 아이패드도 ios-browser', () => {
    expect(
      detectSupport({
        ...android,
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari',
        platform: 'MacIntel',
        maxTouchPoints: 5,
        standalone: false,
      }),
    ).toBe('ios-browser')
  })
  it('PushManager 가 없으면 unsupported', () => {
    expect(detectSupport({ ...android, hasPushManager: false })).toBe(
      'unsupported',
    )
  })
  it('serviceWorker 가 없으면 unsupported', () => {
    expect(detectSupport({ ...android, hasServiceWorker: false })).toBe(
      'unsupported',
    )
  })
  it('Notification 이 없으면 unsupported', () => {
    expect(detectSupport({ ...android, hasNotification: false })).toBe(
      'unsupported',
    )
  })
})

describe('getPushEnvironment', () => {
  it('jsdom 의 기본 환경은 unsupported 다', () => {
    expect(getPushEnvironment().support()).toBe('unsupported')
  })
})
