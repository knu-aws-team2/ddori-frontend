import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ACCESS_TOKEN_STORAGE_KEY,
  clearAccessToken,
  getAccessToken,
  setAccessToken,
  subscribeAccessToken,
} from '@/shared/api/access-token'

describe('access token 저장소', () => {
  // 메모리 값이 남아 뒤 테스트에 번지지 않게, 저장소 모의가 풀린 뒤에도 비운다.
  afterEach(() => {
    vi.restoreAllMocks()
    clearAccessToken()
  })

  it('localStorage 에 저장해 다시 읽는다', () => {
    setAccessToken('token-1')
    expect(localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY)).toBe('token-1')
    expect(getAccessToken()).toBe('token-1')
    clearAccessToken()
    expect(getAccessToken()).toBeNull()
  })

  it('localStorage 를 쓸 수 없어도 멈추지 않고 메모리에 둔다', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    expect(getAccessToken()).toBeNull()
    expect(() => setAccessToken('token-1')).not.toThrow()
    expect(getAccessToken()).toBe('token-1')
    expect(() => clearAccessToken()).not.toThrow()
    expect(getAccessToken()).toBeNull()
  })

  it('새 토큰을 localStorage 에 쓰지 못하면 옛 토큰이 아니라 새 토큰을 돌려준다', () => {
    setAccessToken('old-token')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    setAccessToken('new-token')
    expect(getAccessToken()).toBe('new-token')
    expect(localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY)).toBeNull()
  })

  it('옛 토큰을 지우지도 못하면 메모리의 새 토큰을 우선한다', () => {
    setAccessToken('old-token')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    setAccessToken('new-token')
    expect(getAccessToken()).toBe('new-token')
  })

  it('같은 탭의 변경과 다른 탭의 storage 이벤트를 알려 준다', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeAccessToken(listener)
    setAccessToken('token-1')
    expect(listener).toHaveBeenCalledTimes(1)

    window.dispatchEvent(
      new StorageEvent('storage', { key: ACCESS_TOKEN_STORAGE_KEY }),
    )
    window.dispatchEvent(new StorageEvent('storage', { key: null }))
    window.dispatchEvent(new StorageEvent('storage', { key: 'other' }))
    expect(listener).toHaveBeenCalledTimes(3)

    unsubscribe()
    clearAccessToken()
    expect(listener).toHaveBeenCalledTimes(3)
  })
})
