import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerServiceWorker } from './register-service-worker'

const cleanups: Array<() => void> = []

function registerWithCleanup(
  options: Parameters<typeof registerServiceWorker>[0],
) {
  const stop = registerServiceWorker(options)
  cleanups.push(stop)
  return stop
}

function createFakeContainer({
  controller = null,
  update = vi.fn().mockResolvedValue(undefined),
}: {
  controller?: ServiceWorker | null
  update?: ReturnType<typeof vi.fn>
} = {}) {
  const listeners = new Set<() => void>()
  const register = vi.fn().mockResolvedValue({ update })
  return {
    container: {
      register,
      controller,
      addEventListener: (_type: 'controllerchange', listener: () => void) => {
        listeners.add(listener)
      },
      removeEventListener: (
        _type: 'controllerchange',
        listener: () => void,
      ) => {
        listeners.delete(listener)
      },
    },
    register,
    update,
    emitControllerChange: () => {
      for (const listener of listeners) listener()
    },
  }
}

async function flushMicrotasks() {
  await Promise.resolve()
  await Promise.resolve()
}

describe('registerServiceWorker', () => {
  afterEach(() => {
    while (cleanups.length > 0) cleanups.pop()?.()
    vi.restoreAllMocks()
  })

  it('페이지가 아직 로드 중이면 load 뒤에 등록한다', () => {
    const register = vi.fn().mockResolvedValue(undefined)
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading')
    registerWithCleanup({ prod: true, container: { register } })
    expect(register).not.toHaveBeenCalled()
    window.dispatchEvent(new Event('load'))
    expect(register).toHaveBeenCalledWith('/sw.js', { scope: '/' })
  })

  it('운영이 아니면 등록하지 않는다', () => {
    const register = vi.fn().mockResolvedValue(undefined)
    registerWithCleanup({ prod: false, container: { register } })
    expect(register).not.toHaveBeenCalled()
  })

  it('운영이고 이미 로드됐으면 /sw.js 를 / 범위로 등록한다', () => {
    const register = vi.fn().mockResolvedValue(undefined)
    registerWithCleanup({ prod: true, container: { register } })
    expect(register).toHaveBeenCalledWith('/sw.js', { scope: '/' })
  })

  it('등록이 실패해도 던지지 않는다', async () => {
    const register = vi.fn().mockRejectedValue(new Error('실패'))
    expect(() =>
      registerWithCleanup({ prod: true, container: { register } }),
    ).not.toThrow()
    await flushMicrotasks()
  })

  it('포그라운드로 복귀하면 최소 간격이 지난 뒤 update 를 호출한다', async () => {
    let time = 1_000
    const { container, update } = createFakeContainer()
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')

    registerWithCleanup({
      prod: true,
      container,
      now: () => time,
      minUpdateIntervalMs: 60_000,
    })
    await flushMicrotasks()

    // 등록 직후 60초 미만이면 중복 확인하지 않는다.
    time = 30_000
    document.dispatchEvent(new Event('visibilitychange'))
    await flushMicrotasks()
    expect(update).not.toHaveBeenCalled()

    // 60초가 지나면 포그라운드 복귀 시 업데이트를 확인한다.
    time = 61_000
    document.dispatchEvent(new Event('visibilitychange'))
    await flushMicrotasks()
    expect(update).toHaveBeenCalledTimes(1)

    // 확인 직후 다시 돌아와도 60초 미만이면 건너뛴다.
    time = 100_000
    document.dispatchEvent(new Event('visibilitychange'))
    await flushMicrotasks()
    expect(update).toHaveBeenCalledTimes(1)
  })

  it('숨김 상태(hidden)의 visibilitychange 에서는 update 를 호출하지 않는다', async () => {
    let time = 1_000
    const { container, update } = createFakeContainer()
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')

    registerWithCleanup({ prod: true, container, now: () => time })
    await flushMicrotasks()

    time = 120_000
    document.dispatchEvent(new Event('visibilitychange'))
    await flushMicrotasks()
    expect(update).not.toHaveBeenCalled()
  })

  it('bfcache 에서 복귀한 pageshow(persisted) 에서 update 를 호출한다', async () => {
    let time = 1_000
    const { container, update } = createFakeContainer()

    registerWithCleanup({ prod: true, container, now: () => time })
    await flushMicrotasks()

    time = 120_000
    window.dispatchEvent(
      Object.assign(new Event('pageshow'), { persisted: false }),
    )
    await flushMicrotasks()
    expect(update).not.toHaveBeenCalled()

    window.dispatchEvent(
      Object.assign(new Event('pageshow'), { persisted: true }),
    )
    await flushMicrotasks()
    expect(update).toHaveBeenCalledTimes(1)
  })

  it('오프라인이면 update 를 건너뛰고 온라인 복귀 뒤 바로 확인한다', async () => {
    let time = 1_000
    let online = false
    const { container, update } = createFakeContainer()
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')

    registerWithCleanup({
      prod: true,
      container,
      now: () => time,
      isOnline: () => online,
    })
    await flushMicrotasks()

    time = 120_000
    document.dispatchEvent(new Event('visibilitychange'))
    await flushMicrotasks()
    expect(update).not.toHaveBeenCalled()

    online = true
    time = 121_000
    document.dispatchEvent(new Event('visibilitychange'))
    await flushMicrotasks()
    expect(update).toHaveBeenCalledTimes(1)
  })

  it('update 호출이 실패해도 예외를 던지지 않는다', async () => {
    let time = 1_000
    const update = vi.fn().mockRejectedValue(new Error('네트워크 오류'))
    const { container } = createFakeContainer({ update })
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')

    registerWithCleanup({ prod: true, container, now: () => time })
    await flushMicrotasks()

    time = 120_000
    expect(() =>
      document.dispatchEvent(new Event('visibilitychange')),
    ).not.toThrow()
    await flushMicrotasks()
    expect(update).toHaveBeenCalledTimes(1)
  })

  it('기존 컨트롤러가 있으면 controllerchange 시 한 번만 새로고침한다', () => {
    const reload = vi.fn()
    const { container, emitControllerChange } = createFakeContainer({
      controller: {} as ServiceWorker,
    })

    registerWithCleanup({ prod: true, container, reload })

    emitControllerChange()
    emitControllerChange()
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('최초 설치(기존 컨트롤러 없음)에는 새로고침하지 않고 이후 업데이트에서 새로고침한다', () => {
    const reload = vi.fn()
    const { container, emitControllerChange } = createFakeContainer({
      controller: null,
    })

    registerWithCleanup({ prod: true, container, reload })

    // 최초 SW 활성화: 새로고침하지 않는다.
    emitControllerChange()
    expect(reload).not.toHaveBeenCalled()

    // 같은 세션에서 새 SW 로 교체: 새로고침한다.
    emitControllerChange()
    expect(reload).toHaveBeenCalledTimes(1)
  })
})
