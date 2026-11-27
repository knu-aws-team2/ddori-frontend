import { afterEach, describe, expect, it, vi } from 'vitest'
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

describe('displayMode', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('jsdom 의 기본은 browser 다', () => {
    expect(getPushEnvironment().displayMode()).toBe('browser')
  })

  it('display-mode: standalone 이면 standalone 이다', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(display-mode: standalone)',
    }))
    expect(getPushEnvironment().displayMode()).toBe('standalone')
  })

  it('iOS 홈 화면 앱(navigator.standalone)이면 standalone 이다', () => {
    vi.stubGlobal('navigator', { ...navigator, standalone: true })
    expect(getPushEnvironment().displayMode()).toBe('standalone')
  })
})

describe('브라우저 getRegistration', () => {
  type Worker = { scriptURL: string }
  const worker = (path: string): Worker => ({
    scriptURL: `https://app.test${path}`,
  })

  function stubServiceWorker(container: {
    getRegistration(): Promise<unknown>
    ready: Promise<unknown>
  }) {
    vi.stubGlobal('navigator', { ...navigator, serviceWorker: container })
  }

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('활성 /sw.js 등록이면 바로 돌려준다', async () => {
    const reg = { active: worker('/sw.js') }
    stubServiceWorker({
      getRegistration: async () => reg,
      ready: new Promise(() => {}),
    })
    expect(await getPushEnvironment().getRegistration()).toBe(reg)
  })

  it('MSW 워커는 돌려주지 않는다', async () => {
    stubServiceWorker({
      getRegistration: async () => ({
        active: worker('/mockServiceWorker.js'),
      }),
      ready: new Promise(() => {}),
    })
    expect(await getPushEnvironment().getRegistration()).toBeNull()
  })

  it('/sw.js 가 아직 활성화 중이면 ready 를 기다려 돌려준다', async () => {
    const ready = { active: worker('/sw.js') }
    stubServiceWorker({
      getRegistration: async () => ({ installing: worker('/sw.js') }),
      ready: new Promise((resolve) => setTimeout(() => resolve(ready), 20)),
    })
    expect(await getPushEnvironment().getRegistration()).toBe(ready)
  })

  it('10초 안에 준비되지 않으면 null 이다', async () => {
    vi.useFakeTimers()
    stubServiceWorker({
      getRegistration: async () => ({ installing: worker('/sw.js') }),
      ready: new Promise(() => {}),
    })
    const pending = getPushEnvironment().getRegistration()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(await pending).toBeNull()
  })

  it('ready 가 /sw.js 가 아니면 null 이다', async () => {
    stubServiceWorker({
      getRegistration: async () => ({ installing: worker('/sw.js') }),
      ready: Promise.resolve({ active: worker('/mockServiceWorker.js') }),
    })
    expect(await getPushEnvironment().getRegistration()).toBeNull()
  })
})
