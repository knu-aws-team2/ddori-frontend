import { describe, expect, it, vi } from 'vitest'
import { registerServiceWorker } from './register-service-worker'

describe('registerServiceWorker', () => {
  it('운영이 아니면 등록하지 않는다', () => {
    const register = vi.fn().mockResolvedValue(undefined)
    registerServiceWorker({ prod: false, container: { register } })
    expect(register).not.toHaveBeenCalled()
  })

  it('운영이면 /sw.js 를 / 범위로 등록한다', () => {
    const register = vi.fn().mockResolvedValue(undefined)
    registerServiceWorker({ prod: true, container: { register } })
    expect(register).toHaveBeenCalledWith('/sw.js', { scope: '/' })
  })

  it('등록이 실패해도 던지지 않는다', async () => {
    const register = vi.fn().mockRejectedValue(new Error('실패'))
    expect(() =>
      registerServiceWorker({ prod: true, container: { register } }),
    ).not.toThrow()
    await Promise.resolve()
    await Promise.resolve()
  })
})
