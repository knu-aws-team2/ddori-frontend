import { describe, expect, it, vi } from 'vitest'
import { registerServiceWorker } from './register-service-worker'

describe('registerServiceWorker', () => {
  it('페이지가 아직 로드 중이면 load 뒤에 등록한다', () => {
    const register = vi.fn().mockResolvedValue(undefined)
    const state = vi
      .spyOn(document, 'readyState', 'get')
      .mockReturnValue('loading')
    registerServiceWorker({ prod: true, container: { register } })
    expect(register).not.toHaveBeenCalled()
    window.dispatchEvent(new Event('load'))
    expect(register).toHaveBeenCalledWith('/sw.js', { scope: '/' })
    state.mockRestore()
  })

  it('운영이 아니면 등록하지 않는다', () => {
    const register = vi.fn().mockResolvedValue(undefined)
    registerServiceWorker({ prod: false, container: { register } })
    expect(register).not.toHaveBeenCalled()
  })

  it('운영이고 이미 로드됐으면 /sw.js 를 / 범위로 등록한다', () => {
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
