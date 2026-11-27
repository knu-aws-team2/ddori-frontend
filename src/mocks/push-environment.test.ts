import { describe, expect, it } from 'vitest'
import { createFakePushEnvironment } from '@/mocks/push-environment'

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
})
