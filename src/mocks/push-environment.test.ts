import { describe, expect, it } from 'vitest'
import {
  createFakePushEnvironment,
  pushEnvironmentFor,
} from '@/mocks/push-environment'

describe('createFakePushEnvironment', () => {
  it('requestPermission 은 default 일 때만 결과를 바꾼다', async () => {
    const denied = createFakePushEnvironment({
      permission: 'denied',
      requestResult: 'granted',
    })
    expect(await denied.requestPermission()).toBe('denied')
    const fresh = createFakePushEnvironment({ requestResult: 'granted' })
    expect(await fresh.requestPermission()).toBe('granted')
  })

  it('displayMode 는 기본이 browser 이고 옵션으로 standalone 을 줄 수 있다', () => {
    expect(createFakePushEnvironment().displayMode()).toBe('browser')
    expect(
      createFakePushEnvironment({ displayMode: 'standalone' }).displayMode(),
    ).toBe('standalone')
  })

  it('push-denied 는 브라우저 탭, push-denied-app 은 홈 화면 앱에서 거절한 환경이다', () => {
    const tab = pushEnvironmentFor('push-denied')
    expect([tab.permission(), tab.displayMode()]).toEqual(['denied', 'browser'])
    const app = pushEnvironmentFor('push-denied-app')
    expect([app.permission(), app.displayMode()]).toEqual([
      'denied',
      'standalone',
    ])
  })
})
