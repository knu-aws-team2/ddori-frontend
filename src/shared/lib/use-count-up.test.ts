import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useCountUp } from '@/shared/lib/use-count-up'

function mockReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({ matches: reduce, media: query })),
  )
}

describe('useCountUp', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('움직임 설정을 알 수 없으면 처음부터 목표 값을 돌려준다', () => {
    vi.stubGlobal('matchMedia', undefined)
    const { result } = renderHook(() => useCountUp(15))
    expect(result.current).toBe(15)
  })

  it('움직임을 줄이는 설정이면 처음부터 목표 값을 돌려준다', () => {
    mockReducedMotion(true)
    const { result } = renderHook(() => useCountUp(15))
    expect(result.current).toBe(15)
  })

  it('목표가 0이면 세지 않는다', () => {
    mockReducedMotion(false)
    const { result } = renderHook(() => useCountUp(0))
    expect(result.current).toBe(0)
  })

  it('0에서 시작해 duration 이 지나면 목표 값에 닿는다', () => {
    mockReducedMotion(false)
    const frames: FrameRequestCallback[] = []
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) =>
      frames.push(cb),
    )
    vi.stubGlobal('cancelAnimationFrame', () => {})
    const step = (now: number) => act(() => frames.shift()?.(now))

    const { result } = renderHook(() =>
      useCountUp(15, { delay: 100, duration: 600 }),
    )
    expect(result.current).toBe(0)

    step(0) // 시작
    step(100) // delay 가 끝난 순간
    expect(result.current).toBe(0)
    step(400) // 절반: ease-out 이라 절반보다 많이 올라 있다
    expect(result.current).toBeGreaterThan(7)
    expect(result.current).toBeLessThan(15)
    step(700)
    expect(result.current).toBe(15)
    expect(frames).toHaveLength(0)
  })
})
