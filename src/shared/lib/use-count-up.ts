import { useEffect, useState } from 'react'
import { canAnimate } from '@/shared/lib/motion'

type CountUpOptions = {
  /** 화면에 나온 뒤 세기 시작할 때까지(ms) */
  delay?: number
  /** 0에서 목표까지 세는 시간(ms) */
  duration?: number
}

/**
 * 0에서 target 까지 숫자가 올라가게 보여 준다. 끝으로 갈수록 천천히 멈춘다(ease-out cubic).
 * target 이 0 이하이거나 움직임을 줄이는 설정이면 처음부터 target 을 돌려준다.
 * 처음 그릴 때 한 번만 정하므로, 세는 도중에 다시 그려져도 처음부터 다시 세지 않는다.
 */
export function useCountUp(
  target: number,
  { delay = 0, duration = 600 }: CountUpOptions = {},
): number {
  const [animate] = useState(() => target > 0 && canAnimate())
  const [value, setValue] = useState(0)

  useEffect(() => {
    if (!animate) return
    let frame = 0
    let start: number | null = null
    const tick = (now: number) => {
      start ??= now
      const t = Math.min(1, Math.max(0, (now - start - delay) / duration))
      setValue(Math.round(target * (1 - (1 - t) ** 3)))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [animate, target, delay, duration])

  return animate ? value : target
}
