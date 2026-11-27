import { useEffect } from 'react'
import ririUrgent from '@/shared/assets/characters/riri-urgent.png'

// 받는 중인 Image 를 붙잡아 둔다. 참조가 없으면 브라우저가 객체를 치우면서 요청을 그만둘 수 있다.
const warming: HTMLImageElement[] = []

/**
 * 긴급용 리리 그림을 미리 받아 둔다(#155).
 * 그림은 precache 에서 빠져 있어서(vite.config.ts), 화면을 보는 중에 아이가 "도와줘요"를 누르면 그때 처음 받는다.
 * 그러면 긴급으로 바뀌는 순간 원만 보이다가 리리가 늦게 나타난다. 받은 그림은 HTTP 캐시에 남는다.
 */
export function useWarmUrgentImage(): void {
  useEffect(() => {
    // 다시 들어와도 HTTP 캐시에서 바로 나오므로 비용이 없다.
    const image = new Image()
    image.src = ririUrgent
    warming.splice(0, warming.length, image)
  }, [])
}
